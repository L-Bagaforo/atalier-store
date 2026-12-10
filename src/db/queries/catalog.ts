import "server-only";

import { asc, desc, eq, ne, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { categories, products, productStock } from "@/db/schema";
import type { ImageAsset } from "@/lib/images";
import { type Category, categoryHref, type Product } from "@/lib/products";

/**
 * Cached catalog reads. Everything is tagged "catalog" so a future admin or
 * order flow can call revalidateTag("catalog") (or "product:<slug>") after a
 * write. Until then, edits made directly in the database show up within the
 * "minutes" lifetime.
 */
const CATALOG_TAG = "catalog";

type ProductRow = typeof products.$inferSelect & {
  category: typeof categories.$inferSelect;
  stock: (typeof productStock.$inferSelect)[];
};

const productWith = {
  category: true as const,
  stock: { orderBy: asc(productStock.sortOrder) },
};

function toCategory(row: typeof categories.$inferSelect): Category {
  return { slug: row.slug, title: row.title, href: categoryHref(row.slug) };
}

function toProduct(row: ProductRow): Product {
  const [primary, ...rest] = row.images;
  if (!primary) throw new Error(`Product ${row.slug} has no images`);
  const images: [ImageAsset, ...ImageAsset[]] = [primary, ...rest];

  return {
    slug: row.slug,
    sku: row.sku,
    name: row.name,
    category: toCategory(row.category),
    price: row.priceCents / 100,
    color: row.color,
    images,
    description: row.description,
    details: row.details,
    composition: row.composition,
    care: row.care,
    madeIn: row.madeIn,
    stock: row.stock.map((entry) => ({ size: entry.size, stock: entry.quantity })),
    badge: row.badge ?? undefined,
  };
}

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  const rows = await db.query.categories.findMany({
    orderBy: [asc(categories.sortOrder), asc(categories.title)],
  });
  return rows.map(toCategory);
}

/** Newest products first. */
export async function getNewArrivals(limit = 8): Promise<Product[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  const rows = await db.query.products.findMany({
    with: productWith,
    orderBy: [desc(products.createdAt), asc(products.id)],
    limit,
  });
  return rows.map(toProduct);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG, `product:${slug}`);

  const row = await db.query.products.findFirst({
    where: eq(products.slug, slug),
    with: productWith,
  });
  return row ? toProduct(row) : null;
}

/** Same-category products first, then the rest of the catalog, newest first within each group. */
export async function getRelatedProducts(
  slug: string,
  categorySlug: string,
  limit = 4,
): Promise<Product[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  const sameCategoryFirst = sql`case when ${products.categoryId} = (
    select ${categories.id} from ${categories} where ${categories.slug} = ${categorySlug}
  ) then 0 else 1 end`;

  const rows = await db.query.products.findMany({
    where: ne(products.slug, slug),
    with: productWith,
    orderBy: [sameCategoryFirst, desc(products.createdAt), asc(products.id)],
    limit,
  });
  return rows.map(toProduct);
}

/** Every product slug, for generateStaticParams. */
export async function getProductSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  const rows = await db.select({ slug: products.slug }).from(products).orderBy(asc(products.id));
  return rows.map((row) => row.slug);
}
