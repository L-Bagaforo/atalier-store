/**
 * Shopping bag kept in a cookie (newest line first) so the /bag page and the
 * checkout action can read it on the server. The cookie only says which pieces
 * and how many: prices, stock and order totals always come from the database.
 * Shared by server and client code: keep it free of database and next/headers
 * imports.
 */

export const BAG_COOKIE = "atelier_bag";

/** Most of one product and size a client can hold in the bag. */
export const MAX_LINE_QUANTITY = 10;

const MAX_LINES = 40;
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const SLUG = /^[a-z0-9-]+$/;

/** One product in one size. Price and stock always come from the catalog. */
export type BagLine = { slug: string; size: string; quantity: number };

export function bagLineKey(line: Pick<BagLine, "slug" | "size">): string {
  return `${line.slug}|${line.size}`;
}

export function bagCount(lines: BagLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

/**
 * Accepts the raw cookie (URI-encoded, as document.cookie returns it) or the
 * decoded value (as next/headers returns it).
 */
export function parseBag(value: string | undefined): BagLine[] {
  if (!value) return [];
  let entries: unknown;
  try {
    entries = JSON.parse(value.startsWith("[") ? value : decodeURIComponent(value));
  } catch {
    return [];
  }
  if (!Array.isArray(entries)) return [];

  const lines = new Map<string, BagLine>();
  for (const entry of entries) {
    if (!Array.isArray(entry)) continue;
    const [slug, size, quantity] = entry;
    if (typeof slug !== "string" || !SLUG.test(slug)) continue;
    if (typeof size !== "string" || size.length === 0 || size.length > 32) continue;
    if (!Number.isInteger(quantity) || quantity < 1) continue;
    const line = { slug, size, quantity: Math.min(quantity, MAX_LINE_QUANTITY) };
    if (!lines.has(bagLineKey(line))) lines.set(bagLineKey(line), line);
  }
  return [...lines.values()].slice(0, MAX_LINES);
}

// ── Client store ────────────────────────────────────────────────────────

const listeners = new Set<() => void>();
let cachedRaw: string | undefined;
let cachedLines: BagLine[] = [];

function readCookie(): string | undefined {
  const prefix = `${BAG_COOKIE}=`;
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

function write(lines: BagLine[]) {
  const kept = lines.filter((line) => line.quantity > 0).slice(0, MAX_LINES);
  const value = kept.length
    ? encodeURIComponent(JSON.stringify(kept.map((l) => [l.slug, l.size, l.quantity])))
    : "";
  document.cookie = `${BAG_COOKIE}=${value}; path=/; max-age=${value ? MAX_AGE_SECONDS : 0}; samesite=lax`;
  listeners.forEach((listener) => listener());
}

/** For useSyncExternalStore. */
export function subscribeBag(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Stable array per cookie value, for useSyncExternalStore. */
export function getBagSnapshot(): BagLine[] {
  const raw = readCookie();
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedLines = parseBag(raw);
  }
  return cachedLines;
}

/**
 * Adds to an existing line for the same product and size, or puts a new line
 * first. `max` is the stock on hand; quantities never exceed it or
 * MAX_LINE_QUANTITY. Returns the quantity actually added.
 */
export function addToBag(items: (BagLine & { max: number })[]): number {
  const lines = [...getBagSnapshot()];
  let added = 0;
  for (const item of items) {
    const cap = Math.min(item.max, MAX_LINE_QUANTITY);
    const index = lines.findIndex((line) => bagLineKey(line) === bagLineKey(item));
    const current = index >= 0 ? lines[index].quantity : 0;
    const quantity = Math.min(cap, current + item.quantity);
    added += Math.max(0, quantity - current);
    if (index >= 0) lines[index] = { ...lines[index], quantity };
    else if (quantity > 0) lines.unshift({ slug: item.slug, size: item.size, quantity });
  }
  write(lines);
  return added;
}

export function setBagQuantity(key: string, quantity: number) {
  write(getBagSnapshot().map((line) => (bagLineKey(line) === key ? { ...line, quantity } : line)));
}

export function removeFromBag(key: string) {
  write(getBagSnapshot().filter((line) => bagLineKey(line) !== key));
}

/** Removes several lines at once, e.g. the pieces of a paid order. */
export function removeLinesFromBag(keys: string[]) {
  const remove = new Set(keys);
  const lines = getBagSnapshot();
  if (lines.some((line) => remove.has(bagLineKey(line)))) {
    write(lines.filter((line) => !remove.has(bagLineKey(line))));
  }
}
