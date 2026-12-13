/**
 * Wishlist kept in a cookie (slugs, newest first) so the /wishlist page can
 * render saved products on the server with live stock. Shared by server and
 * client code: keep it free of database and next/headers imports.
 */

export const WISHLIST_COOKIE = "atelier_wishlist";

/** Upper bound so the cookie stays well under browser size limits. */
const MAX_ITEMS = 60;
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365;
const SLUG = /^[a-z0-9-]+$/;
const SEPARATOR = ".";

export function parseWishlist(value: string | undefined): string[] {
  if (!value) return [];
  const slugs = value.split(SEPARATOR).filter((slug) => SLUG.test(slug));
  return [...new Set(slugs)].slice(0, MAX_ITEMS);
}

// ── Client store ────────────────────────────────────────────────────────

const listeners = new Set<() => void>();
let cachedRaw: string | undefined;
let cachedSlugs: string[] = [];

function readCookie(): string | undefined {
  const prefix = `${WISHLIST_COOKIE}=`;
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

function write(slugs: string[]) {
  const value = slugs.slice(0, MAX_ITEMS).join(SEPARATOR);
  document.cookie = `${WISHLIST_COOKIE}=${value}; path=/; max-age=${value ? MAX_AGE_SECONDS : 0}; samesite=lax`;
  listeners.forEach((listener) => listener());
}

/** For useSyncExternalStore. */
export function subscribeWishlist(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Stable array per cookie value, for useSyncExternalStore. */
export function getWishlistSnapshot(): string[] {
  const raw = readCookie();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSlugs = parseWishlist(raw);
  }
  return cachedSlugs;
}

export function toggleWishlist(slug: string) {
  const slugs = getWishlistSnapshot();
  write(slugs.includes(slug) ? slugs.filter((s) => s !== slug) : [slug, ...slugs]);
}

export function removeFromWishlist(remove: Iterable<string>) {
  const drop = new Set(remove);
  write(getWishlistSnapshot().filter((slug) => !drop.has(slug)));
}

export function addToWishlist(slug: string) {
  const slugs = getWishlistSnapshot();
  if (!slugs.includes(slug)) write([slug, ...slugs]);
}
