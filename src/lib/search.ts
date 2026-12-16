/**
 * Search input handling and result types, shared by the /api/search route,
 * the /search page and the header search box. Keep it free of database
 * imports: client components use it.
 */
import type { ImageAsset } from "./images";
import { type Product, type StockStatus, stockStatus, totalStock } from "./products";

/** Longest query we accept; the input enforces it too. */
export const SEARCH_MAX_LENGTH = 64;
/** Fewest characters before we search. */
export const SEARCH_MIN_LENGTH = 2;
/** Extra words past this are ignored. */
export const SEARCH_MAX_TERMS = 5;
/** Products and categories shown in the header dropdown. */
export const SUGGESTION_PRODUCT_LIMIT = 6;
export const SUGGESTION_CATEGORY_LIMIT = 3;

export type ParsedQuery = {
  /** Cleaned query, as shown back to the shopper ("" if nothing usable). */
  text: string;
  /** Lowercased words to match, at most SEARCH_MAX_TERMS. */
  terms: string[];
};

const EMPTY: ParsedQuery = { text: "", terms: [] };

// Letters (with accents), digits, and the punctuation found in product names
// and SKUs: "T-shirt", "Gold / Green", "AT-705112". Everything else, including
// the SQL wildcards % and _, becomes a space.
const DISALLOWED = /[^\p{L}\p{M}\p{N}\s\-'/&.]/gu;
const HAS_WORD_CHAR = /[\p{L}\p{N}]/u;

/**
 * Cleans untrusted input (URL params, the search box). Never throws; returns
 * an empty query when nothing searchable is left.
 */
export function parseSearchQuery(raw: unknown): ParsedQuery {
  if (typeof raw !== "string") return EMPTY;

  const text = raw
    .slice(0, SEARCH_MAX_LENGTH * 4) // bound the work before normalizing
    .normalize("NFKC")
    .replace(DISALLOWED, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, SEARCH_MAX_LENGTH)
    .trim();

  const terms = text
    .toLowerCase()
    .split(" ")
    .filter((term) => HAS_WORD_CHAR.test(term))
    .slice(0, SEARCH_MAX_TERMS);

  if (terms.length === 0) return EMPTY;
  return { text, terms };
}

/** True when the query is long enough to search. */
export function isSearchable(query: ParsedQuery): boolean {
  return query.terms.join("").length >= SEARCH_MIN_LENGTH;
}

export function searchHref(text: string): string {
  return `/search?q=${encodeURIComponent(text)}`;
}

// ── Results ─────────────────────────────────────────────────────────────

/** One product row in the header dropdown: only what the row shows. */
export type ProductSuggestion = {
  slug: string;
  name: string;
  category: string;
  color: string;
  price: number;
  image: ImageAsset;
  stock: StockStatus;
};

export type CategorySuggestion = { title: string; href: string };

export type SearchResponse = {
  query: string;
  products: ProductSuggestion[];
  categories: CategorySuggestion[];
};

export function toProductSuggestion(product: Product): ProductSuggestion {
  return {
    slug: product.slug,
    name: product.name,
    category: product.category.title,
    color: product.color,
    price: product.price,
    image: product.images[0],
    stock: stockStatus(totalStock(product)),
  };
}

// ── Highlighting ────────────────────────────────────────────────────────

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Splits `text` into plain and matching parts, so the UI can bold the matches
 * as React text (never as HTML).
 */
export function highlightParts(text: string, terms: string[]): { text: string; match: boolean }[] {
  if (terms.length === 0) return [{ text, match: false }];
  // Longest first, so "leather" wins over "lea" when both are typed.
  const pattern = [...terms].sort((a, b) => b.length - a.length).map(escapeRegExp).join("|");
  // With a capture group, split() puts the matches at the odd indexes.
  return text
    .split(new RegExp(`(${pattern})`, "giu"))
    .map((part, index) => ({ text: part, match: index % 2 === 1 }))
    .filter((part) => part.text.length > 0);
}
