import "server-only";

import { revalidateTag, updateTag } from "next/cache";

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

/**
 * Expires the same catalog reads from a route handler (Stripe webhook, order
 * reconciliation), where updateTag isn't available. `expire: 0` makes the next
 * read miss, so stock returned by an ended checkout shows at once.
 */
export function expireCatalog(products: string[] = []) {
  revalidateTag("catalog", { expire: 0 });
  for (const slug of new Set(products)) revalidateTag(`product:${slug}`, { expire: 0 });
}
