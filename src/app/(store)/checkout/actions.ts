"use server";

import { and, eq } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { getCheckoutProducts, getPendingOrder } from "@/db/queries/checkout";
import { orders } from "@/db/schema";
import { invalidateCatalog } from "@/lib/admin-cache";
import { auth } from "@/lib/auth";
import { BAG_COOKIE, MAX_LINE_QUANTITY, parseBag } from "@/lib/bag";
import { checkViolation, uniqueViolation } from "@/lib/db-errors";
import { endPendingCheckout } from "@/lib/checkout";
import { type HoldLine, holdStockAndCreateOrder, releaseOrder } from "@/lib/orders";
import { signInHref } from "@/lib/sign-up";
import { appUrl, CHECKOUT_HOLD_MINUTES, CHECKOUT_INTEGRATION_ID, stripe } from "@/lib/stripe";

/** Why checkout sent the customer back to the bag; read by the bag page. */
export type CheckoutNotice = "cancelled" | "unavailable" | "busy" | "error";

function backToBag(notice: CheckoutNotice): never {
  // The bag reads cached stock; make sure it shows the counts that stopped checkout.
  if (notice === "unavailable") invalidateCatalog();
  redirect(`/bag?checkout=${notice}`);
}

/**
 * Ends the customer's earlier checkout, if any, so its stock is free for the
 * new one. If that earlier checkout was in fact completed, sends them to its
 * confirmation instead of starting another.
 */
async function closePendingCheckout(userId: string) {
  const pending = await getPendingOrder(userId);
  if (!pending) return;
  const result = await endPendingCheckout(pending);
  if (result.state === "busy") backToBag("busy");
  if (result.state === "completed") redirect(`/checkout/success?session_id=${encodeURIComponent(result.sessionId)}`);
  invalidateCatalog({ products: result.productSlugs });
}

/**
 * Starts Stripe Checkout for the bag. Takes no input from the form: the bag is
 * read from its cookie here, and every price, product and stock count comes
 * from the database. Holds the stock, creates the pending order, then sends
 * the customer to a Stripe-hosted Checkout page for exactly that order.
 */
export async function startCheckout(): Promise<void> {
  const authSession = await auth.api.getSession({ headers: await headers() });
  if (!authSession) redirect(signInHref("/bag"));
  const { user } = authSession;

  const lines = parseBag((await cookies()).get(BAG_COOKIE)?.value);
  if (lines.length === 0) redirect("/bag");

  // An earlier checkout (say the customer came back from Stripe) may hold the
  // very units this one needs. End it first so its stock counts as available.
  await closePendingCheckout(user.id);

  // 1. Fresh stock check. Sold-out and no-longer-sold pieces are left out, as
  //    the bag already shows them outside the total. A quantity above the
  //    stock means the bag is out of date: send the customer back to it.
  const catalog = await getCheckoutProducts([...new Set(lines.map((line) => line.slug))]);
  const hold: HoldLine[] = [];
  for (const line of lines) {
    const product = catalog.get(line.slug);
    const stock = product?.live ? (product.stock.get(line.size) ?? 0) : 0;
    if (!product || stock <= 0) continue;
    if (line.quantity > stock || line.quantity > MAX_LINE_QUANTITY) backToBag("unavailable");
    hold.push({ productId: product.id, size: line.size, quantity: line.quantity });
  }
  if (hold.length === 0) backToBag("unavailable");

  // 2. Hold the stock and create the order in one statement. The database
  //    check on product_stock is the final word on whether there is enough.
  // Stripe requires a session to stay open at least 30 minutes from creation;
  // the extra minute covers the time between here and Stripe receiving it.
  const reservedUntil = new Date(Date.now() + (CHECKOUT_HOLD_MINUTES + 1) * 60 * 1000);
  let order: Awaited<ReturnType<typeof holdStockAndCreateOrder>>;
  try {
    order = await holdStockAndCreateOrder(user.id, hold, reservedUntil);
  } catch (error) {
    if (checkViolation(error) === "product_stock_quantity_non_negative") backToBag("unavailable");
    if (uniqueViolation(error) === "orders_one_pending_per_user") backToBag("busy");
    throw error;
  }
  if (!order || order.items.length !== hold.length) {
    // A product stopped being sold between the check and the hold.
    if (order) await releaseOrder(order.id, "cancelled");
    backToBag("unavailable");
  }
  const heldSlugs = order.items.map((item) => item.productSlug);
  invalidateCatalog({ products: heldSlugs });

  // 3. Stripe session for exactly the held lines, at the database prices.
  let checkoutUrl: string | null = null;
  try {
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        line_items: order.items.map((item) => ({
          quantity: item.quantity,
          price_data: {
            currency: "usd",
            unit_amount: item.unitPriceCents,
            product_data: {
              name: item.size === "One size" ? item.productName : `${item.productName} — ${item.size}`,
              images: item.image ? [item.image.src] : undefined,
              metadata: { slug: item.productSlug, size: item.size },
            },
          },
        })),
        client_reference_id: order.id,
        metadata: { orderId: order.id },
        payment_intent_data: { metadata: { orderId: order.id } },
        customer_email: user.email,
        shipping_address_collection: { allowed_countries: ["US"] },
        expires_at: Math.floor(reservedUntil.getTime() / 1000),
        success_url: appUrl("/checkout/success?session_id={CHECKOUT_SESSION_ID}"),
        cancel_url: appUrl(`/checkout/cancel?order=${order.id}`),
        integration_identifier: CHECKOUT_INTEGRATION_ID,
      },
      { idempotencyKey: `checkout-${order.id}` },
    );

    // Saved only while the order is still pending. If it isn't (closed by a
    // parallel request), don't send the customer to pay for it.
    const saved = await db
      .update(orders)
      .set({ stripeCheckoutSessionId: session.id })
      .where(and(eq(orders.id, order.id), eq(orders.status, "pending")))
      .returning({ id: orders.id });
    if (saved.length > 0) checkoutUrl = session.url;
    else await stripe.checkout.sessions.expire(session.id).catch(() => {});
  } catch (error) {
    console.error(`Creating the Stripe session for order ${order.id} failed`, error);
  }

  if (!checkoutUrl) {
    const { productSlugs } = await releaseOrder(order.id, "cancelled");
    invalidateCatalog({ products: productSlugs });
    backToBag("error");
  }
  redirect(checkoutUrl);
}
