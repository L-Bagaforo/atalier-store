/**
 * The shopper's privacy choice and the recent searches it allows, both kept in
 * this browser's localStorage. Nothing here is sent to the server.
 *
 * Recent searches are optional: they are only saved after the shopper allows
 * them (privacy banner or /legal/cookies), and withdrawing deletes them. The
 * choice itself is stored without asking, since it is needed to honor it.
 *
 * Browser only: import from client components. Storage can be missing or
 * throw (private browsing, full quota, blocked by settings), so every access
 * is guarded and the site keeps working without it.
 */
import { useSyncExternalStore } from "react";
import { isSearchable, parseSearchQuery } from "./search";

/** Bump when the privacy notice changes meaningfully, to ask again. */
const CONSENT_VERSION = 1;
const CONSENT_KEY = "atelier.privacy";
const RECENT_KEY = "atelier.recentSearches";

export const RECENT_SEARCH_LIMIT = 5;
export const RECENT_SEARCH_DAYS = 30;
const RECENT_SEARCH_TTL_MS = RECENT_SEARCH_DAYS * 24 * 60 * 60 * 1000;

export type PrivacyChoice = {
  /** Remember recent searches on this device. */
  recentSearches: boolean;
  decidedAt: string;
};

// ── Storage access ──────────────────────────────────────────────────────

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage unavailable or full: the feature quietly stays off.
  }
  notify();
}

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function onStorage(event: StorageEvent) {
  // Another tab changed our keys (or cleared storage entirely).
  if (event.key === null || event.key === CONSENT_KEY || event.key === RECENT_KEY) notify();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

// ── Consent ─────────────────────────────────────────────────────────────

let consentRaw: string | null = null;
let consentValue: PrivacyChoice | null = null;

function parseChoice(raw: string | null): PrivacyChoice | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      typeof value === "object" &&
      value !== null &&
      "version" in value &&
      value.version === CONSENT_VERSION &&
      "recentSearches" in value &&
      typeof value.recentSearches === "boolean" &&
      "decidedAt" in value &&
      typeof value.decidedAt === "string"
    ) {
      return { recentSearches: value.recentSearches, decidedAt: value.decidedAt };
    }
  } catch {
    // Corrupt value: ask again.
  }
  return null;
}

/** null until the shopper has made a choice (for this notice version). */
function getChoice(): PrivacyChoice | null {
  const raw = read(CONSENT_KEY);
  if (raw !== consentRaw) {
    consentRaw = raw;
    consentValue = parseChoice(raw);
  }
  return consentValue;
}

export function setPrivacyChoice(choice: { recentSearches: boolean }) {
  // Withdrawing consent deletes what was saved under it, not just future saves.
  if (!choice.recentSearches) write(RECENT_KEY, null);
  write(
    CONSENT_KEY,
    JSON.stringify({
      version: CONSENT_VERSION,
      recentSearches: choice.recentSearches,
      decidedAt: new Date().toISOString(),
    }),
  );
}

/**
 * The shopper's choice: undefined while rendering on the server and during
 * hydration (unknown), null when they haven't chosen yet.
 */
export function usePrivacyChoice(): PrivacyChoice | null | undefined {
  return useSyncExternalStore(subscribe, getChoice, () => undefined);
}

// ── Recent searches ─────────────────────────────────────────────────────

type StoredSearch = { q: string; at: number };

let recentRaw: string | null = null;
let recentValue: StoredSearch[] = [];
// What getRecentSearches last returned, and the inputs it was built from.
const noSearches: string[] = [];
let recentTexts: string[] = noSearches;
let textsAllowed = false;
let textsSource: StoredSearch[] = recentValue;

function parseRecent(raw: string | null): StoredSearch[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value)) return [];
    const now = Date.now();
    return value
      .filter(
        (entry): entry is StoredSearch =>
          typeof entry === "object" &&
          entry !== null &&
          typeof entry.q === "string" &&
          typeof entry.at === "number" &&
          now - entry.at < RECENT_SEARCH_TTL_MS,
      )
      .map((entry) => ({ q: parseSearchQuery(entry.q).text, at: entry.at }))
      .filter((entry) => entry.q.length > 0)
      .slice(0, RECENT_SEARCH_LIMIT);
  } catch {
    return [];
  }
}

function getStoredSearches(): StoredSearch[] {
  const raw = read(RECENT_KEY);
  if (raw !== recentRaw) {
    recentRaw = raw;
    recentValue = parseRecent(raw);
  }
  return recentValue;
}

/** Stable array for useSyncExternalStore; empty unless the shopper allowed it. */
function getRecentSearches(): string[] {
  const allowed = getChoice()?.recentSearches === true;
  const stored = getStoredSearches();
  if (allowed !== textsAllowed || stored !== textsSource) {
    textsAllowed = allowed;
    textsSource = stored;
    recentTexts = allowed && stored.length > 0 ? stored.map((entry) => entry.q) : noSearches;
  }
  return recentTexts;
}

export function useRecentSearches(): string[] {
  return useSyncExternalStore(subscribe, getRecentSearches, () => noSearches);
}

/** Saves a search, newest first, only if the shopper allowed it. */
export function addRecentSearch(input: string) {
  if (getChoice()?.recentSearches !== true) return;
  const query = parseSearchQuery(input);
  if (!isSearchable(query)) return;

  const key = query.text.toLowerCase();
  const next = [
    { q: query.text, at: Date.now() },
    ...getStoredSearches().filter((entry) => entry.q.toLowerCase() !== key),
  ].slice(0, RECENT_SEARCH_LIMIT);
  write(RECENT_KEY, JSON.stringify(next));
}

export function removeRecentSearch(text: string) {
  const key = text.toLowerCase();
  const next = getStoredSearches().filter((entry) => entry.q.toLowerCase() !== key);
  write(RECENT_KEY, next.length > 0 ? JSON.stringify(next) : null);
}

export function clearRecentSearches() {
  write(RECENT_KEY, null);
}
