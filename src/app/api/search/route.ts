import type { NextRequest } from "next/server";
import { searchCategories, searchProducts } from "@/db/queries/catalog";
import {
  isSearchable,
  parseSearchQuery,
  type SearchResponse,
  SUGGESTION_CATEGORY_LIMIT,
  SUGGESTION_PRODUCT_LIMIT,
  toProductSuggestion,
} from "@/lib/search";

/**
 * Suggestions for the header search box: GET /api/search?q=…
 * The query is cleaned again here; the browser's checks are only a courtesy.
 * Reads go through the cached catalog queries, so repeated queries are cheap.
 */
export async function GET(request: NextRequest) {
  const query = parseSearchQuery(request.nextUrl.searchParams.get("q"));

  if (!isSearchable(query)) {
    return Response.json({ query: query.text, products: [], categories: [] } satisfies SearchResponse);
  }

  const [products, categories] = await Promise.all([
    searchProducts(query.terms, SUGGESTION_PRODUCT_LIMIT),
    searchCategories(query.terms, SUGGESTION_CATEGORY_LIMIT),
  ]);

  return Response.json({
    query: query.text,
    products: products.map(toProductSuggestion),
    categories: categories.map(({ title, href }) => ({ title, href })),
  } satisfies SearchResponse);
}
