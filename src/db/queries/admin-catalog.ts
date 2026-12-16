import "server-only";

import { and, asc, count, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, orderItems, orders, products, productStock, stockAdjustments, user } from "@/db/schema";
import type { CatalogStatus, StockFilter } from "@/lib/admin-catalog";
import { LOW_STOCK_THRESHOLD } from "@/lib/products";

/**
 * Admin reads. Deliberately NOT "use cache": admins must see what is in the
 * database right now, including drafts and archived rows. Callers must have
 * passed requireAdmin().
 */

export const ADMIN_PAGE_SIZE = 20;

const totalStock = sql<number>`coalesce((select sum(ps.quantity) from product_stock ps where ps.product_id = ${products.id}), 0)::int`;
const sizeCount = sql<number>`(select count(*) from product_stock ps where ps.product_id = ${products.id})::int`;
const hasLowSize = sql`exists (select 1 from product_stock ps where ps.product_id = ${products.id} and ps.quantity <= ${LOW_STOCK_THRESHOLD})`;

const stockConditions: Record<StockFilter, SQL> = {
  out: sql`${totalStock} = 0`,
  low: sql`${totalStock} > 0 and ${hasLowSize}`,
  in: sql`${totalStock} > 0 and not ${hasLowSize}`,
};

/** `%` and `_` are wildcards in LIKE; match them literally. */
function likePattern(query: string) {
  return `%${query.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export type ProductListFilters = {
  q?: string;
  status?: CatalogStatus;
  category?: string;
  stock?: StockFilter;
  page?: number;
};

export async function listAdminProducts(filters: ProductListFilters) {
  const page = Math.max(1, filters.page ?? 1);
  const q = filters.q?.trim();
  const where = and(
    q
      ? or(
          ilike(products.name, likePattern(q)),
          ilike(products.sku, likePattern(q)),
          ilike(products.slug, likePattern(q)),
        )
      : undefined,
    filters.status ? eq(products.status, filters.status) : undefined,
    filters.category ? eq(categories.slug, filters.category) : undefined,
    filters.stock ? stockConditions[filters.stock] : undefined,
  );

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: products.id,
        slug: products.slug,
        sku: products.sku,
        name: products.name,
        status: products.status,
        priceCents: products.priceCents,
        image: sql<{ src: string; alt: string }>`${products.images}->0`,
        updatedAt: products.updatedAt,
        categoryTitle: categories.title,
        categoryStatus: categories.status,
        totalStock,
        sizeCount,
      })
      .from(products)
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .where(where)
      .orderBy(desc(products.updatedAt), desc(products.id))
      .limit(ADMIN_PAGE_SIZE)
      .offset((page - 1) * ADMIN_PAGE_SIZE),
    db
      .select({ total: count() })
      .from(products)
      .innerJoin(categories, eq(categories.id, products.categoryId))
      .where(where),
  ]);

  return { rows, total, page, pageCount: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}

export type AdminProductRow = Awaited<ReturnType<typeof listAdminProducts>>["rows"][number];

/** Product counts per status, for the list's tabs and the dashboard. */
export async function countProductsByStatus(): Promise<Record<CatalogStatus, number>> {
  const rows = await db
    .select({ status: products.status, total: count() })
    .from(products)
    .groupBy(products.status);
  const counts: Record<CatalogStatus, number> = { active: 0, draft: 0, archived: 0 };
  for (const row of rows) counts[row.status] = row.total;
  return counts;
}

/** Active products that are sold out, or have a size at or below the low-stock threshold. */
export async function countStockAlerts() {
  const [row] = await db
    .select({
      out: sql<number>`count(*) filter (where ${stockConditions.out})::int`,
      low: sql<number>`count(*) filter (where ${stockConditions.low})::int`,
    })
    .from(products)
    .where(eq(products.status, "active"));
  return row;
}

export async function getAdminProduct(id: number) {
  return db.query.products.findFirst({
    where: eq(products.id, id),
    with: { category: true, stock: { orderBy: [asc(productStock.sortOrder), asc(productStock.id)] } },
  });
}

export type AdminProduct = NonNullable<Awaited<ReturnType<typeof getAdminProduct>>>;

/** Units of each size held by checkouts in progress (already taken off product_stock). */
export async function getHeldStock(productId: number): Promise<Map<string, number>> {
  const rows = await db
    .select({ size: orderItems.size, held: sql<number>`sum(${orderItems.quantity})::int` })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(eq(orderItems.productId, productId), eq(orders.status, "pending")))
    .groupBy(orderItems.size);
  return new Map(rows.map((row) => [row.size, Number(row.held)]));
}

export async function getStockHistory(productId: number, limit = 15) {
  return db
    .select({
      id: stockAdjustments.id,
      size: stockAdjustments.size,
      delta: stockAdjustments.delta,
      quantityAfter: stockAdjustments.quantityAfter,
      reason: stockAdjustments.reason,
      note: stockAdjustments.note,
      createdAt: stockAdjustments.createdAt,
      actor: user.name,
    })
    .from(stockAdjustments)
    .leftJoin(user, eq(user.id, stockAdjustments.actorUserId))
    .where(eq(stockAdjustments.productId, productId))
    .orderBy(desc(stockAdjustments.createdAt), desc(stockAdjustments.id))
    .limit(limit);
}

/** Every category, with how many products it holds (all statuses) and how many are active. */
export async function listAdminCategories() {
  return db
    .select({
      id: categories.id,
      slug: categories.slug,
      title: categories.title,
      status: categories.status,
      sortOrder: categories.sortOrder,
      productCount: sql<number>`(select count(*) from products p where p.category_id = ${categories.id})::int`,
      activeCount: sql<number>`(select count(*) from products p where p.category_id = ${categories.id} and p.status = 'active')::int`,
    })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.title));
}

export type AdminCategoryRow = Awaited<ReturnType<typeof listAdminCategories>>[number];

export async function getAdminCategory(id: number) {
  return db.query.categories.findFirst({ where: eq(categories.id, id) });
}

/** For category pickers and filters. */
export async function getCategoryOptions() {
  return db
    .select({ id: categories.id, slug: categories.slug, title: categories.title, status: categories.status })
    .from(categories)
    .orderBy(asc(categories.sortOrder), asc(categories.title));
}
