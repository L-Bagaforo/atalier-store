import "server-only";

import { updateTag } from "next/cache";

/**
 * Expires the storefront's cached catalog reads after an admin write, so the
 * admin (and the next visitor) sees the change at once. Only for server
 * actions: updateTag can't run anywhere else.
 *
 * Every catalog read is tagged "catalog", which is what makes listings, the
 * homepage and related products refresh; the slug tags are expired too so a
 * future narrower invalidation keeps working.
 */
export function invalidateCatalog({
  products = [],
  categories = [],
}: { products?: string[]; categories?: string[] } = {}) {
  updateTag("catalog");
  for (const slug of new Set(products)) updateTag(`product:${slug}`);
  for (const slug of new Set(categories)) updateTag(`category:${slug}`);
}
