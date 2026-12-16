"use server";

import { and, eq, sql } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { categories, products, productStock } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { invalidateCatalog } from "@/lib/admin-cache";
import {
  ADJUSTMENT_REASONS,
  type AdminFormState,
  type AdjustmentReason,
  type CatalogStatus,
  isCatalogStatus,
  parseUnsplashId,
  SLUG_PATTERN,
} from "@/lib/admin-catalog";
import { uniqueViolation } from "@/lib/db-errors";
import { type ImageAsset, unsplash, unsplashDetail } from "@/lib/images";

// ── Product details ──────────────────────────────────────────────────

export type ProductField =
  | "name"
  | "slug"
  | "sku"
  | "categoryId"
  | "price"
  | "color"
  | "badge"
  | "description"
  | "details"
  | "composition"
  | "care"
  | "madeIn"
  | "images"
  | "sizes";

export type ProductFormState = AdminFormState<ProductField>;

const TEXT_LIMITS: Partial<Record<ProductField, number>> = {
  name: 120,
  slug: 80,
  sku: 40,
  color: 60,
  badge: 24,
  description: 2000,
  details: 2000,
  composition: 300,
  care: 300,
  madeIn: 60,
};

const MAX_PRICE_DOLLARS = 1_000_000;
const MAX_SIZE_LENGTH = 32; // the bag cookie rejects longer sizes

function text(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function parseImages(formData: FormData): { images: ImageAsset[]; error?: string } {
  const ids = formData.getAll("imageId").map(String);
  const views = formData.getAll("imageView").map(String);
  const alts = formData.getAll("imageAlt").map((value) => String(value).trim());
  const images: ImageAsset[] = [];

  for (const [index, raw] of ids.entries()) {
    if (!raw.trim() && !alts[index]) continue; // blank row
    const id = parseUnsplashId(raw);
    if (!id) return { images, error: `Image ${index + 1}: enter an Unsplash photo id or URL.` };
    const alt = alts[index];
    if (!alt) return { images, error: `Image ${index + 1}: describe the image for screen readers.` };
    images.push(views[index] === "detail" ? unsplashDetail(id, alt) : unsplash(id, alt));
  }
  if (images.length === 0) return { images, error: "Add at least one image." };
  if (images.length > 8) return { images, error: "Use 8 images or fewer." };
  return { images };
}

function parseSizes(value: string): { sizes: string[]; error?: string } {
  const sizes = [...new Set(value.split(/[,\n]/).map((size) => size.trim()).filter(Boolean))];
  const tooLong = sizes.find((size) => size.length > MAX_SIZE_LENGTH);
  if (tooLong) return { sizes, error: `"${tooLong}" is too long; use ${MAX_SIZE_LENGTH} characters or fewer.` };
  return { sizes };
}

/** Creates a product (as a draft) or updates one. Slugs can only change while a product is a draft. */
export async function saveProduct(_previous: ProductFormState, formData: FormData): Promise<ProductFormState> {
  await requireAdmin();

  const id = Number(formData.get("id")) || null;
  const fields = {
    name: text(formData, "name"),
    slug: text(formData, "slug").toLowerCase(),
    sku: text(formData, "sku").toUpperCase(),
    categoryId: text(formData, "categoryId"),
    price: text(formData, "price"),
    color: text(formData, "color"),
    badge: text(formData, "badge"),
    description: text(formData, "description"),
    details: text(formData, "details"),
    composition: text(formData, "composition"),
    care: text(formData, "care"),
    madeIn: text(formData, "madeIn"),
    sizes: text(formData, "sizes"),
  };
  const values: Partial<Record<ProductField, string>> = { ...fields };
  const errors: Partial<Record<ProductField, string>> = {};

  const existing = id
    ? ((await db.query.products.findFirst({
        where: eq(products.id, id),
        columns: { id: true, slug: true, status: true },
        with: { category: { columns: { slug: true } } },
      })) ?? null)
    : null;
  if (id && !existing) return { status: "error", message: "This product no longer exists.", fieldErrors: {}, values };
  const slugLocked = existing !== null && existing.status !== "draft";
  if (slugLocked) fields.slug = existing.slug;

  for (const name of ["name", "slug", "sku", "color", "description", "composition", "care", "madeIn"] as const) {
    if (!fields[name]) errors[name] = "Required.";
  }
  for (const [name, limit] of Object.entries(TEXT_LIMITS) as [ProductField, number][]) {
    const value = fields[name as keyof typeof fields];
    if (value && value.length > limit) errors[name] = `Use ${limit} characters or fewer.`;
  }
  if (fields.slug && !SLUG_PATTERN.test(fields.slug))
    errors.slug = "Lowercase letters, numbers and single hyphens only.";
  if (fields.sku && !/^[A-Z0-9-]+$/.test(fields.sku)) errors.sku = "Letters, numbers and hyphens only.";

  const price = Number(fields.price);
  if (!fields.price) errors.price = "Required.";
  else if (!Number.isInteger(price) || price < 0 || price > MAX_PRICE_DOLLARS)
    errors.price = "Whole US dollars, e.g. 1250.";

  const categoryId = Number(fields.categoryId);
  const category = Number.isInteger(categoryId)
    ? await db.query.categories.findFirst({
        where: eq(categories.id, categoryId),
        columns: { id: true, slug: true },
      })
    : undefined;
  if (!category) errors.categoryId = "Choose a category.";

  const { images, error: imageError } = parseImages(formData);
  if (imageError) errors.images = imageError;

  const { sizes, error: sizeError } = parseSizes(fields.sizes);
  if (!id && sizeError) errors.sizes = sizeError;

  if (Object.keys(errors).length > 0 || !category) {
    return { status: "error", message: "Please correct the highlighted fields.", fieldErrors: errors, values };
  }

  const row = {
    name: fields.name,
    slug: fields.slug,
    sku: fields.sku,
    categoryId: category.id,
    priceCents: price * 100,
    color: fields.color,
    badge: fields.badge || null,
    description: fields.description,
    details: fields.details
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    composition: fields.composition,
    care: fields.care,
    madeIn: fields.madeIn,
    images,
  };

  let productId: number;
  try {
    if (existing) {
      await db.update(products).set(row).where(eq(products.id, existing.id));
      productId = existing.id;
    } else {
      const [created] = await db
        .insert(products)
        .values({ ...row, status: "draft" })
        .returning({ id: products.id });
      productId = created.id;
      // Sizes start at zero; quantities are set on the product page, which logs them.
      if (sizes.length > 0) {
        await db
          .insert(productStock)
          .values(sizes.map((size, index) => ({ productId, size, quantity: 0, sortOrder: index })));
      }
    }
  } catch (error) {
    const constraint = uniqueViolation(error);
    if (constraint === "products_slug_unique")
      return { status: "error", fieldErrors: { slug: "Another product uses this slug." }, values };
    if (constraint === "products_sku_unique")
      return { status: "error", fieldErrors: { sku: "Another product uses this style number." }, values };
    console.error("Saving product failed", error);
    return { status: "error", message: "The product couldn't be saved. Please try again.", fieldErrors: {}, values };
  }

  invalidateCatalog({
    products: [fields.slug, ...(existing ? [existing.slug] : [])],
    categories: [category.slug, ...(existing ? [existing.category.slug] : [])],
  });

  if (!existing) redirect(`/admin/products/${productId}?created=1`);
  return { status: "success", message: "Changes saved." };
}

// ── Status ───────────────────────────────────────────────────────────

export type StatusFormState = AdminFormState<"status">;

/** Publish, archive, restore or move back to draft. Publishing needs at least one size. */
export async function setProductStatus(
  _previous: StatusFormState,
  formData: FormData,
): Promise<StatusFormState> {
  await requireAdmin();

  const id = Number(formData.get("id"));
  const status = formData.get("status");
  if (!Number.isInteger(id) || !isCatalogStatus(status))
    return { status: "error", message: "Unknown product or status.", fieldErrors: {} };

  const product = await db.query.products.findFirst({
    where: eq(products.id, id),
    columns: { slug: true },
    with: { category: { columns: { slug: true } }, stock: { columns: { id: true } } },
  });
  if (!product) return { status: "error", message: "This product no longer exists.", fieldErrors: {} };
  if (status === "active" && product.stock.length === 0)
    return { status: "error", message: "Add at least one size before publishing.", fieldErrors: {} };

  await db.update(products).set({ status }).where(eq(products.id, id));
  invalidateCatalog({ products: [product.slug], categories: [product.category.slug] });
  return { status: "success", message: STATUS_MESSAGES[status] };
}

const STATUS_MESSAGES: Record<CatalogStatus, string> = {
  active: "Published. The product is live on the storefront.",
  draft: "Moved to drafts. It is hidden from the storefront.",
  archived: "Archived. It is hidden from the storefront; saved bags show it as sold out.",
};

// ── Stock ────────────────────────────────────────────────────────────

export type StockFormState = AdminFormState<"reason" | "note" | "size" | "quantity">;

const MAX_STOCK = 100_000;

async function productSlugs(productId: number) {
  return db.query.products.findFirst({
    where: eq(products.id, productId),
    columns: { slug: true },
    with: { category: { columns: { slug: true } } },
  });
}

/**
 * Sets one size to the count the admin entered. The form also sends the count
 * the admin was looking at (`expected`); the update only applies if stock still
 * equals it, so a change someone else made in the meantime (or a checkout holding or
 * returning stock) is never silently overwritten. One statement updates the row and writes the
 * audit entry with the resulting difference.
 */
export async function setStock(_previous: StockFormState, formData: FormData): Promise<StockFormState> {
  const session = await requireAdmin();

  const productId = Number(formData.get("productId"));
  const stockId = Number(formData.get("stockId"));
  const expected = Number(formData.get("expected"));
  const quantityRaw = String(formData.get("quantity") ?? "").trim();
  const quantity = Number(quantityRaw);
  const reason = String(formData.get("reason") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 200) || null;
  const values = { quantity: quantityRaw, reason, note: note ?? "" };

  if (!/^\d+$/.test(quantityRaw) || quantity > MAX_STOCK)
    return { status: "error", fieldErrors: { quantity: "Enter a whole number, 0 or more." }, values };
  if (!Number.isInteger(expected) || expected < 0)
    return { status: "error", message: "Reload the page and try again.", fieldErrors: {}, values };
  if (quantity === expected)
    return { status: "error", fieldErrors: { quantity: "That is already the current stock." }, values };
  if (!(ADJUSTMENT_REASONS as readonly string[]).includes(reason))
    return { status: "error", fieldErrors: { reason: "Choose a reason." }, values };

  const delta = quantity - expected;
  const result = await db.execute<{ quantity_after: number }>(sql`
    with updated as (
      update product_stock
      set quantity = ${quantity}::int, updated_at = now()
      where id = ${stockId} and product_id = ${productId} and quantity = ${expected}::int
      returning product_id, size, quantity
    )
    insert into stock_adjustments (product_id, size, delta, quantity_after, reason, note, actor_user_id)
    select product_id, size, ${delta}::int, quantity,
      ${reason as AdjustmentReason}::stock_adjustment_reason, ${note}::text, ${session.user.id}::text
    from updated
    returning quantity_after
  `);

  const [row] = result.rows;
  if (!row) {
    const current = await db.query.productStock.findFirst({
      where: and(eq(productStock.id, stockId), eq(productStock.productId, productId)),
      columns: { quantity: true },
    });
    // Re-render the page so the row shows the count that is really stored now.
    refresh();
    return {
      status: "error",
      fieldErrors: {
        quantity: current
          ? `Stock changed to ${current.quantity} since you opened this page. Nothing was saved; check the new count and try again.`
          : "This size no longer exists.",
      },
      values: { ...values, quantity: "" },
    };
  }

  const product = await productSlugs(productId);
  invalidateCatalog({ products: product ? [product.slug] : [], categories: product ? [product.category.slug] : [] });
  return { status: "success", message: `Saved. Stock is now ${row.quantity_after} (${delta > 0 ? "+" : ""}${delta}).` };
}

/** Adds a size at the end of the list, logging its starting quantity. */
export async function addSize(_previous: StockFormState, formData: FormData): Promise<StockFormState> {
  const session = await requireAdmin();

  const productId = Number(formData.get("productId"));
  const size = String(formData.get("size") ?? "").trim();
  const quantityRaw = String(formData.get("quantity") ?? "").trim() || "0";
  const quantity = Number(quantityRaw);
  const values = { size, quantity: quantityRaw };

  const fieldErrors: Partial<Record<"size" | "quantity", string>> = {};
  if (!size) fieldErrors.size = "Enter a size, e.g. M, EU 39 or One size.";
  else if (size.length > MAX_SIZE_LENGTH) fieldErrors.size = `Use ${MAX_SIZE_LENGTH} characters or fewer.`;
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > MAX_STOCK)
    fieldErrors.quantity = "A whole number, 0 or more.";
  if (Object.keys(fieldErrors).length > 0) return { status: "error", fieldErrors, values };

  try {
    await db.execute(sql`
      with inserted as (
        insert into product_stock (product_id, size, quantity, sort_order)
        select ${productId}::int, ${size}::text, ${quantity}::int,
          coalesce((select max(sort_order) + 1 from product_stock where product_id = ${productId}), 0)
        where exists (select 1 from products where id = ${productId})
        returning product_id, size, quantity
      )
      insert into stock_adjustments (product_id, size, delta, quantity_after, reason, actor_user_id)
      select product_id, size, quantity, quantity, 'new_size'::stock_adjustment_reason, ${session.user.id}::text
      from inserted
    `);
  } catch (error) {
    if (uniqueViolation(error) === "product_stock_product_id_size_unique")
      return { status: "error", fieldErrors: { size: "This product already has that size." }, values };
    console.error("Adding size failed", error);
    return { status: "error", message: "The size couldn't be added. Please try again.", fieldErrors: {}, values };
  }

  const product = await productSlugs(productId);
  invalidateCatalog({ products: product ? [product.slug] : [], categories: product ? [product.category.slug] : [] });
  return { status: "success", message: `Added ${size}.` };
}

/**
 * Removes a size, only once its stock is zero and no checkout in progress holds
 * any of it (an ending checkout returns its stock to this row). Saved bags with
 * it then show it as sold out.
 */
export async function removeSize(_previous: StockFormState, formData: FormData): Promise<StockFormState> {
  await requireAdmin();

  const productId = Number(formData.get("productId"));
  const stockId = Number(formData.get("stockId"));

  const notHeld = sql`not exists (
    select 1 from order_items oi join orders o on o.id = oi.order_id
    where o.status = 'pending' and oi.product_id = ${productStock.productId} and oi.size = ${productStock.size}
  )`;
  const deleted = await db
    .delete(productStock)
    .where(
      and(eq(productStock.id, stockId), eq(productStock.productId, productId), eq(productStock.quantity, 0), notHeld),
    )
    .returning({ size: productStock.size });
  if (deleted.length === 0)
    return {
      status: "error",
      message: "Only sizes with zero stock, and none held in a checkout in progress, can be removed.",
      fieldErrors: {},
    };

  const product = await productSlugs(productId);
  invalidateCatalog({ products: product ? [product.slug] : [], categories: product ? [product.category.slug] : [] });
  return { status: "success", message: `Removed ${deleted[0].size}.` };
}
