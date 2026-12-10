/**
 * Loads the sample catalog into the database: `npm run db:seed`.
 *
 * Idempotent: categories and products are upserted by slug, and each seeded
 * product's stock rows are replaced. Rows not in the seed data are left alone.
 * Runs under tsx outside Next.js, so it builds its own client rather than
 * importing ./index (which is server-only).
 */
import { loadEnvConfig } from "@next/env";
import { neon } from "@neondatabase/serverless";
import { inArray, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/neon-http";
import { categories, products, productStock } from "./schema";
import { seedCategories, seedProducts } from "./seed-data";

loadEnvConfig(process.cwd());

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

const db = drizzle({ client: neon(url) });

/** `excluded.<column>`: the value the conflicting INSERT tried to write. */
const excluded = (column: string) => sql.raw(`excluded.${column}`);

async function main() {
  const categoryRows = await db
    .insert(categories)
    .values(seedCategories.map((category, index) => ({ ...category, sortOrder: index })))
    .onConflictDoUpdate({
      target: categories.slug,
      set: { title: excluded("title"), sortOrder: excluded("sort_order"), updatedAt: sql`now()` },
    })
    .returning({ id: categories.id, slug: categories.slug });

  const categoryIds = new Map(categoryRows.map((row) => [row.slug, row.id]));

  // Earlier entries are newer, so "New In" (created_at desc) keeps the seed order.
  const now = Date.now();
  const productRows = await db
    .insert(products)
    .values(
      seedProducts.map((product, index) => {
        const categoryId = categoryIds.get(product.category);
        if (categoryId === undefined) {
          throw new Error(`Unknown category "${product.category}" for ${product.slug}`);
        }
        return {
          categoryId,
          slug: product.slug,
          sku: product.sku,
          name: product.name,
          priceCents: product.price * 100,
          color: product.color,
          images: product.images,
          description: product.description,
          details: product.details,
          composition: product.composition,
          care: product.care,
          madeIn: product.madeIn,
          badge: product.badge ?? null,
          createdAt: new Date(now - index * 60_000),
        };
      }),
    )
    .onConflictDoUpdate({
      target: products.slug,
      set: {
        categoryId: excluded("category_id"),
        sku: excluded("sku"),
        name: excluded("name"),
        priceCents: excluded("price_cents"),
        color: excluded("color"),
        images: excluded("images"),
        description: excluded("description"),
        details: excluded("details"),
        composition: excluded("composition"),
        care: excluded("care"),
        madeIn: excluded("made_in"),
        badge: excluded("badge"),
        updatedAt: sql`now()`,
      },
    })
    .returning({ id: products.id, slug: products.slug });

  const productIds = new Map(productRows.map((row) => [row.slug, row.id]));

  const stockRows = seedProducts.flatMap((product) =>
    product.stock.map((entry, index) => ({
      productId: productIds.get(product.slug)!,
      size: entry.size,
      quantity: entry.quantity,
      sortOrder: index,
    })),
  );

  // One HTTP request, run in a single transaction.
  await db.batch([
    db.delete(productStock).where(inArray(productStock.productId, [...productIds.values()])),
    db.insert(productStock).values(stockRows),
  ]);

  console.log(
    `Seeded ${categoryRows.length} categories, ${productRows.length} products, ${stockRows.length} stock rows.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
