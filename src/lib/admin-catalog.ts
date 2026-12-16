/**
 * Admin catalog types, labels and pure helpers, shared by admin server actions
 * and client forms. Keep this file free of database and server-only imports.
 */
import { UNSPLASH_DETAIL_SEARCH } from "./images";

export const CATALOG_STATUSES = ["active", "draft", "archived"] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

export const STATUS_LABELS: Record<CatalogStatus, string> = {
  active: "Active",
  draft: "Draft",
  archived: "Archived",
};

export function isCatalogStatus(value: unknown): value is CatalogStatus {
  return typeof value === "string" && (CATALOG_STATUSES as readonly string[]).includes(value);
}

/** Reasons an admin can give for a stock adjustment ("new_size" is set by the system). */
export const ADJUSTMENT_REASONS = ["restock", "correction", "damage", "return"] as const;
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number];

export const REASON_LABELS: Record<
  AdjustmentReason | "new_size" | "checkout_hold" | "checkout_release",
  string
> = {
  restock: "Restock",
  correction: "Count correction",
  damage: "Damaged",
  return: "Customer return",
  new_size: "Size added",
  checkout_hold: "Held for checkout",
  checkout_release: "Checkout ended, returned",
};

/** Stock filter on the product list. */
export const STOCK_FILTERS = ["in", "low", "out"] as const;
export type StockFilter = (typeof STOCK_FILTERS)[number];
export const STOCK_FILTER_LABELS: Record<StockFilter, string> = {
  in: "In stock",
  low: "Low stock",
  out: "Sold out",
};

/** Same pattern the bag and wishlist cookies accept. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const UNSPLASH_ID = /^\d{9,}-[0-9a-f]{6,}$/i;

/**
 * Accepts an Unsplash photo id ("1608234808654-2a8875faa7fd"), "photo-<id>",
 * or an images.unsplash.com URL, and returns the id; null if it isn't one.
 */
export function parseUnsplashId(input: string): string | null {
  const value = input.trim();
  const fromUrl = value.match(/images\.unsplash\.com\/photo-([^?/#]+)/i)?.[1];
  const id = fromUrl ?? value.replace(/^photo-/i, "");
  return UNSPLASH_ID.test(id) ? id : null;
}

export type ImageView = "full" | "detail";

/** Splits a stored image src back into the id and view the admin form edits. */
export function describeImageSrc(src: string): { id: string; view: ImageView } {
  return {
    id: parseUnsplashId(src) ?? src,
    view: src.endsWith(UNSPLASH_DETAIL_SEARCH) ? "detail" : "full",
  };
}

/** State returned by admin form actions; `values` echoes what was typed so it survives an error. */
export type AdminFormState<F extends string> =
  | { status: "idle" }
  | {
      status: "error";
      message?: string;
      fieldErrors: Partial<Record<F, string>>;
      values?: Partial<Record<F, string>>;
    }
  | { status: "success"; message: string };

export function adminHref(
  path: string,
  params: Record<string, string | number | undefined | null>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}
