import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { type ProductImage, products } from "./catalog";

/**
 * Where an order is in its life. Separate from `payment_status`, which only
 * records what Stripe says about the money.
 *
 * - `pending`: checkout is open; the order's stock is held (already taken off
 *   `product_stock.quantity`).
 * - `confirmed`: Stripe confirmed payment of the full total; the hold is the sale.
 * - `needs_review`: Stripe took a payment that doesn't fit the order (a
 *   different amount or currency, or a checkout that had already ended).
 *   Someone has to look at it.
 * - `expired`: the Checkout Session expired unpaid; stock returned.
 * - `cancelled`: ended without a sale for any other reason (a delayed payment
 *   failed, a newer checkout replaced it, Stripe was unreachable); stock returned.
 */
export const orderStatus = pgEnum("order_status", ["pending", "confirmed", "needs_review", "expired", "cancelled"]);
export type OrderStatus = (typeof orderStatus.enumValues)[number];

/**
 * The payment as Stripe reports it, set only from a verified webhook event or
 * a server-side read of the Checkout Session. Never from the browser.
 *
 * - `unpaid`: nothing collected yet.
 * - `processing`: the customer finished checkout with a delayed payment method;
 *   Stripe will report success or failure later.
 * - `paid`: Stripe collected the payment.
 * - `failed`: the delayed payment failed.
 */
export const paymentStatus = pgEnum("order_payment_status", ["unpaid", "processing", "paid", "failed"]);
export type PaymentStatus = (typeof paymentStatus.enumValues)[number];

/** Shipping details copied from the Checkout Session once it is paid. */
export type OrderShipping = {
  name: string | null;
  address: {
    line1: string | null;
    line2: string | null;
    city: string | null;
    state: string | null;
    postalCode: string | null;
    country: string | null;
  };
};

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** The signed-in customer who started checkout. Orders are never anonymous. */
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    status: orderStatus("status").notNull().default("pending"),
    paymentStatus: paymentStatus("payment_status").notNull().default("unpaid"),
    /** Lowercase ISO code, as Stripe uses it. */
    currency: text("currency").notNull().default("usd"),
    /** Sum of the order's lines at their snapshot prices, in cents. */
    subtotalCents: integer("subtotal_cents").notNull(),
    /** Always 0 for now (complimentary shipping); kept so the total adds up explicitly. */
    shippingCents: integer("shipping_cents").notNull().default(0),
    /** Always 0 for now (no tax collected); kept so the total adds up explicitly. */
    taxCents: integer("tax_cents").notNull().default(0),
    /** What Stripe must collect: subtotal + shipping + tax. */
    totalCents: integer("total_cents").notNull(),
    /** What Stripe reports it collected (`amount_total` of the paid session). */
    amountPaidCents: integer("amount_paid_cents"),
    /** Stripe Checkout Session (`cs_…`). Null until the session has been created. */
    stripeCheckoutSessionId: text("stripe_checkout_session_id").unique(),
    /** Stripe PaymentIntent (`pi_…`), known once the customer pays. */
    stripePaymentIntentId: text("stripe_payment_intent_id").unique(),
    /** Receipt email and shipping address as entered in Stripe Checkout. */
    email: text("email"),
    shipping: jsonb("shipping").$type<OrderShipping>(),
    /** When the stock hold ends: the Checkout Session's `expires_at`. */
    reservedUntil: timestamp("reserved_until", { withTimezone: true }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** Set in the same statement that returned the held stock, so it's returned once. */
    stockReleasedAt: timestamp("stock_released_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("orders_user_id_created_at_idx").on(table.userId, table.createdAt),
    index("orders_status_reserved_until_idx").on(table.status, table.reservedUntil),
    // One open checkout per customer, so nobody can hoard stock.
    uniqueIndex("orders_one_pending_per_user").on(table.userId).where(sql`${table.status} = 'pending'`),

    check("orders_currency_format", sql`${table.currency} ~ '^[a-z]{3}$'`),
    check(
      "orders_amounts_non_negative",
      sql`${table.subtotalCents} >= 0 and ${table.shippingCents} >= 0 and ${table.taxCents} >= 0
        and (${table.amountPaidCents} is null or ${table.amountPaidCents} >= 0)`,
    ),
    check(
      "orders_total_adds_up",
      sql`${table.totalCents} = ${table.subtotalCents} + ${table.shippingCents} + ${table.taxCents}`,
    ),
    check(
      "orders_stripe_id_formats",
      sql`(${table.stripeCheckoutSessionId} is null or ${table.stripeCheckoutSessionId} like 'cs\\_%')
        and (${table.stripePaymentIntentId} is null or ${table.stripePaymentIntentId} like 'pi\\_%')`,
    ),

    // Payment status and order status can't contradict each other.
    check(
      "orders_paid_has_payment_details",
      sql`(${table.paymentStatus} = 'paid') = (${table.paidAt} is not null)
        and (${table.paymentStatus} <> 'paid'
          or (${table.amountPaidCents} is not null and ${table.stripeCheckoutSessionId} is not null))`,
    ),
    check(
      "orders_confirmed_is_paid_in_full",
      sql`${table.status} <> 'confirmed'
        or (${table.paymentStatus} = 'paid' and ${table.amountPaidCents} = ${table.totalCents}
          and ${table.stripePaymentIntentId} is not null)`,
    ),
    check(
      "orders_status_matches_payment",
      sql`case ${table.status}
        when 'pending' then ${table.paymentStatus} in ('unpaid', 'processing')
        when 'expired' then ${table.paymentStatus} = 'unpaid'
        when 'cancelled' then ${table.paymentStatus} in ('unpaid', 'failed')
        else true end`,
    ),
    // Stock is held while pending or confirmed, and returned when the order
    // expires or is cancelled.
    check(
      "orders_stock_released_matches_status",
      sql`case ${table.status}
        when 'pending' then ${table.stockReleasedAt} is null
        when 'confirmed' then ${table.stockReleasedAt} is null
        when 'expired' then ${table.stockReleasedAt} is not null
        when 'cancelled' then ${table.stockReleasedAt} is not null
        else true end`,
    ),
  ],
);

/**
 * One product and size in an order. Name, SKU, color, size, image and price
 * are a snapshot taken when checkout started, so the order reads the same
 * after the product is edited or archived.
 */
export const orderItems = pgTable(
  "order_items",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    productSlug: text("product_slug").notNull(),
    productName: text("product_name").notNull(),
    sku: text("sku").notNull(),
    color: text("color").notNull(),
    size: text("size").notNull(),
    image: jsonb("image").$type<ProductImage>(),
    /** Cents, copied from `products.price_cents` on the server; never from the client. */
    unitPriceCents: integer("unit_price_cents").notNull(),
    quantity: integer("quantity").notNull(),
  },
  (table) => [
    unique("order_items_order_id_product_id_size_unique").on(table.orderId, table.productId, table.size),
    index("order_items_product_id_size_idx").on(table.productId, table.size),
    check("order_items_unit_price_cents_non_negative", sql`${table.unitPriceCents} >= 0`),
    // 10 is MAX_LINE_QUANTITY in src/lib/bag.ts.
    check("order_items_quantity_range", sql`${table.quantity} between 1 and 10`),
  ],
);

/**
 * Every Stripe webhook event received, for deduplication. An event whose
 * `processed_at` is set has been handled and is acknowledged again without
 * doing anything; one that failed keeps `processed_at` null so Stripe's retry
 * runs it again.
 */
export const stripeEvents = pgTable(
  "stripe_events",
  {
    /** Stripe's event id (`evt_…`). */
    id: text("id").primaryKey(),
    type: text("type").notNull(),
    /** The order the event is about, if any. Not a foreign key: events for unknown orders are kept too. */
    orderId: uuid("order_id"),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
    processedAt: timestamp("processed_at", { withTimezone: true }),
  },
  (table) => [
    index("stripe_events_order_id_idx").on(table.orderId),
    check("stripe_events_id_format", sql`${table.id} like 'evt\\_%'`),
  ],
);

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(user, { fields: [orders.userId], references: [user.id] }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));
