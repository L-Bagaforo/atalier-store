import "server-only";

import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { db } from "@/db";
import { type OrderShipping, type OrderStatus, orders, type PaymentStatus } from "@/db/schema";

/**
 * Order state changes. Each one is a single SQL statement guarded by the
 * order's current status, so running it twice (a duplicate webhook, the
 * success page and the webhook at the same time, a retry) changes nothing the
 * second time. Stock is held and returned in the same statement that creates or
 * closes the order, so it can never be returned twice or lost in between.
 *
 * `payment_status` only ever comes from Stripe: a signature-verified webhook
 * event or a Checkout Session read on the server. Never from the browser, and
 * never from the customer reaching the success page.
 */

/** A bag line resolved against the database: product id, not a client-sent price. */
export type HoldLine = { productId: number; size: string; quantity: number };

export type HeldOrder = {
  id: string;
  totalCents: number;
  items: {
    productSlug: string;
    productName: string;
    size: string;
    image: { src: string; alt: string } | null;
    unitPriceCents: number;
    quantity: number;
  }[];
};

/**
 * Creates a pending order and takes its stock off `product_stock`, in one
 * statement. Prices are copied from `products` inside the statement; the
 * subtotal and total are summed from them.
 *
 * Throws a Postgres check violation (`product_stock_quantity_non_negative`)
 * when a size doesn't have enough stock: the whole statement, order included,
 * is then rolled back. Row locks make concurrent checkouts for the same size
 * wait for each other, so the last unit can only be held once.
 *
 * Lines whose product stopped being live are skipped, so the caller must check
 * that every line came back.
 */
export async function holdStockAndCreateOrder(
  userId: string,
  lines: HoldLine[],
  reservedUntil: Date,
): Promise<HeldOrder | null> {
  const wanted = sql.join(
    lines.map((line) => sql`(${line.productId}::int, ${line.size}::text, ${line.quantity}::int)`),
    sql`, `,
  );

  const result = await db.execute<{ id: string; total_cents: number; items: HeldOrder["items"] }>(sql`
    with wanted (product_id, size, quantity) as (values ${wanted}),
    held as (
      update product_stock ps
      set quantity = ps.quantity - w.quantity, updated_at = now()
      from wanted w, products p, categories c
      where ps.product_id = w.product_id and ps.size = w.size
        and p.id = w.product_id and c.id = p.category_id
        and p.status = 'active' and c.status = 'active'
      returning ps.product_id, ps.size, w.quantity as held, ps.quantity as quantity_after,
        p.slug, p.name, p.sku, p.color, p.price_cents, p.images -> 0 as image
    ),
    new_order as (
      insert into orders (user_id, subtotal_cents, total_cents, reserved_until)
      select ${userId}::text, coalesce(sum(price_cents * held), 0), coalesce(sum(price_cents * held), 0),
        ${reservedUntil.toISOString()}::timestamptz
      from held
      returning id, total_cents
    ),
    items as (
      insert into order_items (order_id, product_id, product_slug, product_name, sku, color, size, image,
        unit_price_cents, quantity)
      select o.id, h.product_id, h.slug, h.name, h.sku, h.color, h.size, h.image, h.price_cents, h.held
      from held h cross join new_order o
      returning id, product_slug, product_name, size, image, unit_price_cents, quantity
    ),
    audit as (
      insert into stock_adjustments (product_id, size, delta, quantity_after, reason, order_id)
      select h.product_id, h.size, -h.held, h.quantity_after, 'checkout_hold'::stock_adjustment_reason, o.id
      from held h cross join new_order o
    )
    select o.id, o.total_cents,
      coalesce((
        select json_agg(json_build_object(
          'productSlug', i.product_slug, 'productName', i.product_name, 'size', i.size, 'image', i.image,
          'unitPriceCents', i.unit_price_cents, 'quantity', i.quantity
        ) order by i.id)
        from items i
      ), '[]'::json) as items
    from new_order o
  `);

  const [row] = result.rows;
  return row ? { id: row.id, totalCents: Number(row.total_cents), items: row.items } : null;
}

/**
 * Why a pending order ended without a sale:
 * - `expired`: the Checkout Session expired unpaid.
 * - `cancelled`: the customer cancelled, a newer checkout replaced it, or Stripe was unreachable.
 * - `payment_failed`: a delayed payment failed (status `cancelled`, payment `failed`).
 */
export type ReleaseReason = "expired" | "cancelled" | "payment_failed";

/**
 * Closes a pending order without a sale and returns its held stock, in one
 * statement. Does nothing (and returns `released: false`) unless the order is
 * still pending, so stock comes back exactly once.
 */
export async function releaseOrder(
  orderId: string,
  reason: ReleaseReason,
): Promise<{ released: boolean; productSlugs: string[] }> {
  const status: OrderStatus = reason === "expired" ? "expired" : "cancelled";
  const payment = reason === "payment_failed" ? sql`'failed'::order_payment_status` : sql`payment_status`;

  const result = await db.execute<{ released: number; slugs: string[] }>(sql`
    with released as (
      update orders
      set status = ${status}::order_status, payment_status = ${payment}, stock_released_at = now(), updated_at = now()
      where id = ${orderId}::uuid and status = 'pending'
      returning id
    ),
    items as (
      select oi.product_id, oi.size, oi.quantity
      from order_items oi join released r on r.id = oi.order_id
    ),
    restored as (
      update product_stock ps
      set quantity = ps.quantity + i.quantity, updated_at = now()
      from items i
      where ps.product_id = i.product_id and ps.size = i.size
      returning ps.product_id, ps.size, i.quantity as returned, ps.quantity as quantity_after
    ),
    audit as (
      insert into stock_adjustments (product_id, size, delta, quantity_after, reason, order_id)
      select product_id, size, returned, quantity_after, 'checkout_release'::stock_adjustment_reason,
        ${orderId}::uuid
      from restored
    )
    select (select count(*) from released)::int as released,
      coalesce((
        select json_agg(distinct p.slug) from restored r join products p on p.id = r.product_id
      ), '[]'::json) as slugs
  `);

  const [row] = result.rows;
  return { released: Number(row?.released ?? 0) > 0, productSlugs: row?.slugs ?? [] };
}

function shippingFrom(session: Stripe.Checkout.Session): OrderShipping | null {
  const details = session.collected_information?.shipping_details;
  if (!details) return null;
  const { address } = details;
  return {
    name: details.name ?? null,
    address: {
      line1: address.line1 ?? null,
      line2: address.line2 ?? null,
      city: address.city ?? null,
      state: address.state ?? null,
      postalCode: address.postal_code ?? null,
      country: address.country ?? null,
    },
  };
}

function idOf(value: string | { id: string } | null): string | null {
  return typeof value === "string" ? value : (value?.id ?? null);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isOrderId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** Our order id for a Checkout Session, from fields only our server sets. */
export function orderIdFromSession(session: Stripe.Checkout.Session): string | null {
  const id = session.client_reference_id ?? session.metadata?.orderId ?? null;
  return isOrderId(id) ? id : null;
}

export type SyncResult =
  | { outcome: "unknown_order" }
  | { outcome: "unchanged"; orderId: string; status: OrderStatus }
  | { outcome: "confirmed" | "needs_review" | "processing"; orderId: string }
  | { outcome: "released"; orderId: string; reason: ReleaseReason; productSlugs: string[] };

type OrderForSync = {
  id: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  totalCents: number;
  currency: string;
};

/**
 * Records a paid session on its order. Confirms the order only if Stripe
 * collected exactly its total, in its currency, with a PaymentIntent;
 * otherwise flags it `needs_review`. Acts only on a pending order whose
 * session is this one (or not saved yet).
 */
async function recordPayment(order: OrderForSync, session: Stripe.Checkout.Session): Promise<SyncResult> {
  const paymentIntentId = idOf(session.payment_intent);
  const amountPaid = session.amount_total ?? 0;
  const inFull = amountPaid === order.totalCents && session.currency === order.currency && paymentIntentId !== null;
  if (!inFull) {
    console.error(
      `Order ${order.id}: session ${session.id} collected ${amountPaid} ${session.currency} ` +
        `(payment ${paymentIntentId ?? "none"}), expected ${order.totalCents} ${order.currency}. Flagged for review.`,
    );
  }
  const payment = {
    paymentStatus: "paid" as const,
    paidAt: new Date(),
    amountPaidCents: amountPaid,
    email: session.customer_details?.email ?? null,
    shipping: shippingFrom(session),
    stripeCheckoutSessionId: session.id,
    stripePaymentIntentId: paymentIntentId,
  };

  const updated = await db
    .update(orders)
    .set({ ...payment, status: inFull ? "confirmed" : "needs_review" })
    .where(
      and(
        eq(orders.id, order.id),
        eq(orders.status, "pending"),
        or(eq(orders.stripeCheckoutSessionId, session.id), isNull(orders.stripeCheckoutSessionId)),
      ),
    )
    .returning({ id: orders.id });
  if (updated.length > 0) return { outcome: inFull ? "confirmed" : "needs_review", orderId: order.id };

  // Not pending any more. A repeat of a handled event finds it confirmed: fine.
  // But if the order had ended and its stock was returned, Stripe has money
  // for a sale we no longer hold: flag it so it shows up in the admin, to be
  // refunded or fulfilled by hand.
  const flagged = await db
    .update(orders)
    .set({ ...payment, status: "needs_review" })
    .where(and(eq(orders.id, order.id), inArray(orders.status, ["expired", "cancelled"]), eq(orders.paymentStatus, order.paymentStatus)))
    .returning({ id: orders.id });
  if (flagged.length > 0) {
    console.error(`Order ${order.id} had ended (stock returned) but session ${session.id} was paid. Flagged for review.`);
    return { outcome: "needs_review", orderId: order.id };
  }
  return { outcome: "unchanged", orderId: order.id, status: order.status };
}

async function loadOrderForSession(session: Stripe.Checkout.Session) {
  const orderId = orderIdFromSession(session);
  if (!orderId) return null;
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
    columns: {
      id: true,
      status: true,
      paymentStatus: true,
      totalCents: true,
      currency: true,
      stripeCheckoutSessionId: true,
    },
  });
  // The session must be the one saved on the order (or none saved yet, if the
  // server stopped between creating the session and saving its id).
  if (!order || (order.stripeCheckoutSessionId && order.stripeCheckoutSessionId !== session.id)) return null;
  return order;
}

/**
 * Brings an order in line with its Checkout Session, as Stripe reports it.
 * Used by the webhook, the success page (which reads the session from Stripe
 * on the server; it never trusts the browser) and order reconciliation.
 *
 * - complete + paid → `confirmed` (or `needs_review`)
 * - complete + unpaid → payment `processing`: a delayed payment method; the
 *   stock stays held until it succeeds or fails
 * - expired → `expired`, stock returned
 * - open → nothing
 */
export async function syncCheckoutSession(session: Stripe.Checkout.Session): Promise<SyncResult> {
  const order = await loadOrderForSession(session);
  if (!order) return { outcome: "unknown_order" };

  if (session.status === "complete" && session.payment_status === "paid") {
    return recordPayment(order, session);
  }
  if (session.status === "complete" && session.payment_status === "unpaid") {
    const updated = await db
      .update(orders)
      .set({ paymentStatus: "processing", stripeCheckoutSessionId: session.id })
      .where(and(eq(orders.id, order.id), eq(orders.status, "pending"), eq(orders.paymentStatus, "unpaid")))
      .returning({ id: orders.id });
    if (updated.length > 0) return { outcome: "processing", orderId: order.id };
  }
  if (session.status === "expired") {
    const { released, productSlugs } = await releaseOrder(order.id, "expired");
    if (released) return { outcome: "released", orderId: order.id, reason: "expired", productSlugs };
  }
  return { outcome: "unchanged", orderId: order.id, status: order.status };
}

/** A delayed payment failed after the session completed: cancel the order and return its stock. */
export async function failCheckoutSession(session: Stripe.Checkout.Session): Promise<SyncResult> {
  const order = await loadOrderForSession(session);
  if (!order) return { outcome: "unknown_order" };
  const { released, productSlugs } = await releaseOrder(order.id, "payment_failed");
  return released
    ? { outcome: "released", orderId: order.id, reason: "payment_failed", productSlugs }
    : { outcome: "unchanged", orderId: order.id, status: order.status };
}
