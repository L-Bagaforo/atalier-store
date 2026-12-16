import "server-only";

import { asc, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { type OrderStatus, orderItems, orders, user } from "@/db/schema";

/** Admin order reads. Not cached: admins must see the current state. */

export async function listAdminOrders(status?: OrderStatus, limit = 100) {
  return db
    .select({
      id: orders.id,
      status: orders.status,
      paymentStatus: orders.paymentStatus,
      totalCents: orders.totalCents,
      createdAt: orders.createdAt,
      paidAt: orders.paidAt,
      email: orders.email,
      customer: user.email,
      pieces: sql<number>`(select coalesce(sum(${orderItems.quantity}), 0)::int from ${orderItems} where ${orderItems.orderId} = ${orders.id})`,
    })
    .from(orders)
    .innerJoin(user, eq(user.id, orders.userId))
    .where(status ? eq(orders.status, status) : undefined)
    .orderBy(desc(orders.createdAt))
    .limit(limit);
}

export async function getAdminOrder(id: string) {
  return db.query.orders.findFirst({
    where: eq(orders.id, id),
    with: {
      items: { orderBy: [asc(orderItems.id)] },
      user: { columns: { name: true, email: true } },
    },
  });
}
