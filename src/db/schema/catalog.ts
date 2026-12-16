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
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import { orders } from "./orders";

/** `{ src, alt }` image entry stored in `products.images`. Mirrors `ImageAsset` in src/lib/images.ts. */
export type ProductImage = { src: string; alt: string };

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/**
 * Storefront visibility of a product or category. Only `active` rows (in an
 * `active` category) appear on the storefront; `draft` is work in progress and
 * `archived` is retired. Nothing is hard-deleted, so old links and saved bags
 * keep resolving.
 */
export const catalogStatus = pgEnum("catalog_status", ["draft", "active", "archived"]);
export type CatalogStatus = (typeof catalogStatus.enumValues)[number];

export const categories = pgTable("categories", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  /** Display order in navigation and category listings. */
  sortOrder: integer("sort_order").notNull().default(0),
  status: catalogStatus("status").notNull().default("active"),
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
    status: catalogStatus("status").notNull().default("active"),
    ...timestamps,
  },
  (table) => [
    index("products_category_id_idx").on(table.categoryId),
    index("products_created_at_idx").on(table.createdAt),
    index("products_status_created_at_idx").on(table.status, table.createdAt),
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

export const stockAdjustmentReason = pgEnum("stock_adjustment_reason", [
  "restock",
  "correction",
  "damage",
  "return",
  "new_size",
  // Written by checkout, not by an admin: stock held for a pending order, and
  // returned when that order expires, fails or is cancelled.
  "checkout_hold",
  "checkout_release",
]);
export type StockAdjustmentReason = (typeof stockAdjustmentReason.enumValues)[number];

/**
 * Audit log of stock changes: admin edits, plus checkout holds and releases
 * (which carry `order_id` and no actor). Each row is written in the same
 * statement as the change it records. Product and size are kept as a snapshot
 * so history survives a size being removed.
 */
export const stockAdjustments = pgTable(
  "stock_adjustments",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    size: text("size").notNull(),
    delta: integer("delta").notNull(),
    quantityAfter: integer("quantity_after").notNull(),
    reason: stockAdjustmentReason("reason").notNull(),
    note: text("note"),
    actorUserId: text("actor_user_id").references(() => user.id, { onDelete: "set null" }),
    orderId: uuid("order_id").references(() => orders.id, { onDelete: "set null" }),
    createdAt: timestamps.createdAt,
  },
  (table) => [index("stock_adjustments_product_id_created_at_idx").on(table.productId, table.createdAt)],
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
