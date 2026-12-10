/**
 * Product types and pure helpers shared by server and client components.
 * Catalog data comes from the database via src/db/queries/catalog.ts; keep
 * this file free of database imports so client components can use it.
 */
import type { ImageAsset } from "./images";

export type Category = {
  slug: string;
  title: string;
  href: string;
};

/** Stock on hand for one size of a product. */
export type SizeStock = {
  /** Size label; single-size items use ONE_SIZE. */
  size: string;
  stock: number;
};

export type Product = {
  slug: string;
  /** Style number shown on the product page. */
  sku: string;
  name: string;
  category: Category;
  /** Whole US dollars. */
  price: number;
  color: string;
  /** First image is the primary view used on product cards. */
  images: [ImageAsset, ...ImageAsset[]];
  description: string;
  details: string[];
  composition: string;
  care: string;
  madeIn: string;
  /** Sizes in display order. */
  stock: SizeStock[];
  badge?: string;
};

export const ONE_SIZE = "One size";

/** Stock at or below this count is shown as "low stock". */
export const LOW_STOCK_THRESHOLD = 3;

export type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

export function stockStatus(stock: number): StockStatus {
  if (stock <= 0) return "out_of_stock";
  if (stock <= LOW_STOCK_THRESHOLD) return "low_stock";
  return "in_stock";
}

export function totalStock(product: Product): number {
  return product.stock.reduce((sum, entry) => sum + entry.stock, 0);
}

export function isOneSize(product: Product): boolean {
  return product.stock.length === 1 && product.stock[0].size === ONE_SIZE;
}

export function categoryHref(slug: string): string {
  return `/categories/${slug}`;
}

const priceFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatPrice(amount: number): string {
  return priceFormatter.format(amount);
}
