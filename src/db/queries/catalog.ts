import "server-only";

import { and, asc, desc, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { categories, products, productStock } from "@/db/schema";
import type { ImageAsset } from "@/lib/images";
import { type Category, categoryHref, type Product } from "@/lib/products";

/**
 * Cached storefront reads. Everything is tagged "catalog"; admin writes call
 * updateTag("catalog") (see src/lib/admin-cache.ts). Edits made directly in the
 * database show up within the "minutes" lifetime.
 *
 * Only live products (status `active`, in an `active` category) are listed.
 * Every query here must apply `isLive` / `isActiveCategory`, except
 * getProductsBySlugs, which keeps resolving saved bag and wishlist slugs.
 * Search takes terms already cleaned by parseSearchQuery (src/lib/search.ts).
 */
const CATALOG_TAG = "catalog";

const isActiveCategory = eq(categories.status, "active");

// Relational queries rewrite column references to the root table's alias, so
// the subquery uses a plain aliased identifier.
const isLive = and(
  eq(products.status, "active"),
  sql`exists (select 1 from categories c where c.id = ${products.categoryId} and c.status = 'active')`,
);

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
    where: isActiveCategory,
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
    where: isLive,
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
    where: and(eq(products.slug, slug), isLive),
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
    where: and(ne(products.slug, slug), isLive),
    with: productWith,
    orderBy: [sameCategoryFirst, desc(products.createdAt), asc(products.id)],
    limit,
  });
  return rows.map(toProduct);
}

/** A category and its products, newest first; null if the category doesn't exist. */
export async function getCategoryWithProducts(
  slug: string,
): Promise<{ category: Category; products: Product[] } | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG, `category:${slug}`);

  const category = await db.query.categories.findFirst({
    where: and(eq(categories.slug, slug), isActiveCategory),
  });
  if (!category) return null;

  const rows = await db.query.products.findMany({
    where: and(eq(products.categoryId, category.id), eq(products.status, "active")),
    with: productWith,
    orderBy: [desc(products.createdAt), asc(products.id)],
  });
  return { category: toCategory(category), products: rows.map(toProduct) };
}

/**
 * Products for the given slugs, in the order given; unknown slugs are skipped.
 * Used for saved bags and wishlists, so products that are no longer live are
 * still returned, with no stock, and show as sold out instead of vanishing.
 */
export async function getProductsBySlugs(slugs: string[]): Promise<Product[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG, ...slugs.map((slug) => `product:${slug}`));

  if (slugs.length === 0) return [];
  const rows = await db.query.products.findMany({
    where: inArray(products.slug, slugs),
    with: productWith,
  });
  const bySlug = new Map(
    rows.map((row) => {
      const product = toProduct(row);
      const live = row.status === "active" && row.category.status === "active";
      return [row.slug, live ? product : { ...product, stock: product.stock.map((e) => ({ ...e, stock: 0 })) }];
    }),
  );
  return slugs.flatMap((slug) => bySlug.get(slug) ?? []);
}

/**
 * Suggestions for a wishlist: in-stock products not already saved, from the
 * saved products' categories first, then the rest of the catalog, newest first.
 */
export async function getWishlistSuggestions(
  excludeSlugs: string[],
  categorySlugs: string[],
  limit = 8,
): Promise<Product[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  // Relational queries rewrite every column reference to the root table's
  // alias, so subquery tables use plain aliased identifiers.
  const inStock = sql`exists (
    select 1 from product_stock ps where ps.product_id = ${products.id} and ps.quantity > 0
  )`;
  const savedCategoryFirst =
    categorySlugs.length > 0
      ? sql`case when ${products.categoryId} in (
          select c.id from categories c where c.slug in (${sql.join(
            categorySlugs.map((slug) => sql`${slug}`),
            sql`, `,
          )})
        ) then 0 else 1 end`
      : undefined;

  const rows = await db.query.products.findMany({
    where: and(isLive, inStock, excludeSlugs.length > 0 ? notInArray(products.slug, excludeSlugs) : undefined),
    with: productWith,
    orderBy: [
      ...(savedCategoryFirst ? [savedCategoryFirst] : []),
      desc(products.createdAt),
      asc(products.id),
    ],
    limit,
  });
  return rows.map(toProduct);
}

// ── Search ──────────────────────────────────────────────────────────────

/**
 * Case-insensitive regex (for `~*`) matching a word that starts with `term`:
 * "leat" finds "Leather" and "men" finds "Men" but not "Women". `\m` is
 * Postgres's start-of-word marker; every non-alphanumeric character is
 * escaped, so the term is always literal.
 */
function wordStartPattern(term: string): string {
  return `\\m${term.replace(/[^\p{L}\p{N}]/gu, "\\$&")}`;
}

/**
 * Live products where every term (from parseSearchQuery) starts a word of
 * their name, color, SKU or category title. Products with stock come first, then names
 * that start with the query, then names that contain it, newest first.
 */
export async function searchProducts(terms: string[], limit: number): Promise<Product[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  if (terms.length === 0) return [];

  // Subqueries use plain aliased identifiers (see isLive).
  const haystack = sql`concat_ws(' ', ${products.name}, ${products.color}, ${products.sku},
    (select c.title from categories c where c.id = ${products.categoryId}))`;
  const matchesEveryTerm = and(...terms.map((term) => sql`${haystack} ~* ${wordStartPattern(term)}`));

  const phrase = terms.join(" ").replace(/[\\%_]/g, "\\$&");
  const inStockFirst = sql`case when exists (
    select 1 from product_stock ps where ps.product_id = ${products.id} and ps.quantity > 0
  ) then 0 else 1 end`;
  const nameRank = sql`case
    when ${products.name} ilike ${`${phrase}%`} then 0
    when ${products.name} ilike ${`%${phrase}%`} then 1
    else 2 end`;

  const rows = await db.query.products.findMany({
    where: and(isLive, matchesEveryTerm),
    with: productWith,
    orderBy: [inStockFirst, nameRank, desc(products.createdAt), asc(products.id)],
    limit,
  });
  return rows.map(toProduct);
}

/** Active categories where every term starts a word of the title. */
export async function searchCategories(terms: string[], limit: number): Promise<Category[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  if (terms.length === 0) return [];

  const rows = await db.query.categories.findMany({
    where: and(isActiveCategory, ...terms.map((term) => sql`${categories.title} ~* ${wordStartPattern(term)}`)),
    orderBy: [asc(categories.sortOrder), asc(categories.title)],
    limit,
  });
  return rows.map(toCategory);
}

/** Every live category slug, for generateStaticParams. */
export async function getCategorySlugs(): Promise<string[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  const rows = await db
    .select({ slug: categories.slug })
    .from(categories)
    .where(isActiveCategory)
    .orderBy(asc(categories.id));
  return rows.map((row) => row.slug);
}

/** Every live product slug, for generateStaticParams. */
export async function getProductSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);

  const rows = await db
    .select({ slug: products.slug })
    .from(products)
    .innerJoin(categories, eq(categories.id, products.categoryId))
    .where(and(eq(products.status, "active"), isActiveCategory))
    .orderBy(asc(products.id));
  return rows.map((row) => row.slug);
}
