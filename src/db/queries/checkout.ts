import "server-only";

import { and, asc, eq, inArray, lt } from "drizzle-orm";
import { db } from "@/db";
import { orderItems, orders, products, productStock } from "@/db/schema";

/**
 * Checkout reads. Deliberately NOT cached: checkout must see the prices, status
 * and stock that are in the database right now, not a copy from minutes ago.
 */

export type CheckoutProduct = {
  id: number;
  slug: string;
  live: boolean;
  stock: Map<string, number>;
};

/** Products for the bag's slugs, with whether each is live and its stock per size. */
export async function getCheckoutProducts(slugs: string[]): Promise<Map<string, CheckoutProduct>> {
  if (slugs.length === 0) return new Map();
  const rows = await db.query.products.findMany({
    where: inArray(products.slug, slugs),
    columns: { id: true, slug: true, status: true },
    with: {
      category: { columns: { status: true } },
      stock: { columns: { size: true, quantity: true }, orderBy: asc(productStock.sortOrder) },
    },
  });
  return new Map(
    rows.map((row) => [
      row.slug,
      {
        id: row.id,
        slug: row.slug,
        live: row.status === "active" && row.category.status === "active",
        stock: new Map(row.stock.map((entry) => [entry.size, entry.quantity])),
      },
    ]),
  );
}

/** The customer's checkout in progress, if any (at most one, by a unique index). */
export async function getPendingOrder(userId: string) {
  return db.query.orders.findFirst({
    where: and(eq(orders.userId, userId), eq(orders.status, "pending")),
    columns: { id: true, stripeCheckoutSessionId: true, createdAt: true },
  });
}

/** One of the customer's orders, if it is still pending. Never another customer's. */
export async function getCustomerPendingOrder(orderId: string, userId: string) {
  return db.query.orders.findFirst({
    where: and(eq(orders.id, orderId), eq(orders.userId, userId), eq(orders.status, "pending")),
    columns: { id: true, stripeCheckoutSessionId: true, createdAt: true },
  });
}

/** An order with its lines, only if it belongs to this customer. */
export async function getCustomerOrderBySession(sessionId: string, userId: string) {
  return db.query.orders.findFirst({
    where: and(eq(orders.stripeCheckoutSessionId, sessionId), eq(orders.userId, userId)),
    with: { items: { orderBy: [asc(orderItems.id)] } },
  });
}

export type CustomerOrder = NonNullable<Awaited<ReturnType<typeof getCustomerOrderBySession>>>;

/** Pending orders whose hold ended a while ago: candidates for reconciliation with Stripe. */
export async function getOverdueOrders(olderThan: Date, limit = 50) {
  return db.query.orders.findMany({
    where: and(eq(orders.status, "pending"), lt(orders.reservedUntil, olderThan)),
    columns: { id: true, stripeCheckoutSessionId: true },
    orderBy: [asc(orders.reservedUntil)],
    limit,
  });
}
