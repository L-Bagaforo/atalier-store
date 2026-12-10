import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

/** `{ src, alt }` image entry stored in `products.images`. Mirrors `ImageAsset` in src/lib/images.ts. */
export type ProductImage = { src: string; alt: string };

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const categories = pgTable("categories", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  /** Display order in navigation and category listings. */
  sortOrder: integer("sort_order").notNull().default(0),
  ...timestamps,
});

export const products = pgTable(
  "products",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "restrict" }),
    slug: text("slug").notNull().unique(),
    /** Style number shown on the product page. */
    sku: text("sku").notNull().unique(),
    name: text("name").notNull(),
    /** US cents. */
    priceCents: integer("price_cents").notNull(),
    color: text("color").notNull(),
    /** Ordered; the first image is the primary view used on product cards. */
    images: jsonb("images").$type<ProductImage[]>().notNull(),
    description: text("description").notNull(),
    details: text("details").array().notNull().default(sql`'{}'::text[]`),
    composition: text("composition").notNull(),
    care: text("care").notNull(),
    madeIn: text("made_in").notNull(),
    /** Optional merchandising label, e.g. "New" or "Limited". */
    badge: text("badge"),
    ...timestamps,
  },
  (table) => [
    index("products_category_id_idx").on(table.categoryId),
    index("products_created_at_idx").on(table.createdAt),
    check("products_price_cents_non_negative", sql`${table.priceCents} >= 0`),
    check("products_has_image", sql`jsonb_array_length(${table.images}) >= 1`),
  ],
);

/**
 * Stock on hand per product and size. Single-size products have one row with
 * the size "One size". A row is only a size and a quantity: it has no SKU,
 * price or image of its own.
 */
export const productStock = pgTable(
  "product_stock",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    size: text("size").notNull(),
    quantity: integer("quantity").notNull().default(0),
    /** Keeps sizes in display order (XS → XL, EU 38 → 44). */
    sortOrder: integer("sort_order").notNull().default(0),
    updatedAt: timestamps.updatedAt,
  },
  (table) => [
    unique("product_stock_product_id_size_unique").on(table.productId, table.size),
    check("product_stock_quantity_non_negative", sql`${table.quantity} >= 0`),
  ],
);

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  stock: many(productStock),
}));

export const productStockRelations = relations(productStock, ({ one }) => ({
  product: one(products, {
    fields: [productStock.productId],
    references: [products.id],
  }),
}));
