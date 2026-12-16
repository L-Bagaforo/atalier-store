"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { primaryNav, popularSearches } from "@/lib/catalog";
import { addRecentSearch, clearRecentSearches, usePrivacyChoice, useRecentSearches } from "@/lib/privacy";
import { formatPrice } from "@/lib/products";
import {
  highlightParts,
  isSearchable,
  parseSearchQuery,
  type ProductSuggestion,
  SEARCH_MAX_LENGTH,
  type SearchResponse,
  searchHref,
} from "@/lib/search";
import { CloseIcon, SearchIcon } from "../icons";
import { StockBadge } from "../product/stock-indicator";

/** Wait after the last keystroke before asking the server. */
const DEBOUNCE_MS = 150;
/** Responses kept in memory while the box is open. */
const MAX_CACHED_RESPONSES = 30;

// The header shows two triggers (left on phones, right on desktop) for one dialog.
const openers = new Set<() => void>();

/**
 * Search icon in the header. A real link to /search, so it still works if the
 * dialog isn't ready (or with a modified click); a plain click opens the box.
 */
export function SearchTrigger({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/search"
      aria-label="Search"
      aria-haspopup="dialog"
      className={className}
      onClick={(event) => {
        if (openers.size === 0 || event.button !== 0) return;
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        openers.forEach((open) => open());
      }}
    >
      <SearchIcon />
    </Link>
  );
}

type Option =
  | { kind: "query"; text: string; href: string }
  | { kind: "link"; label: string; href: string }
  | { kind: "product"; product: ProductSuggestion; href: string }
  | { kind: "all"; text: string; href: string };

/** Props for a suggestion link; focus stays in the input (aria-activedescendant). */
type OptionLinkProps = {
  id: string;
  role: "option";
  "aria-selected": boolean;
  tabIndex: number;
  href: string;
  "data-option-index": number;
  onMouseMove: () => void;
};

/**
 * Expanding search bar with predictive suggestions, as a modal <dialog> that
 * drops from the top of the page (full screen on phones). Suggestions come
 * from /api/search; recent searches are kept on this device only when the
 * shopper allowed it (src/lib/privacy.ts).
 */
export function SearchDialog() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const pathname = usePathname();
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;

  const [query, setQuery] = useState("");
  const [active, setActive] = useState(-1);
  // Responses by normalized query, so going back a letter shows results at once.
  const [responses, setResponses] = useState<Map<string, SearchResponse>>(() => new Map());
  const [lastKey, setLastKey] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const recent = useRecentSearches();
  const choice = usePrivacyChoice();

  const parsed = useMemo(() => parseSearchQuery(query), [query]);
  const searchable = isSearchable(parsed);
  const key = parsed.terms.join(" ");
  const current = searchable ? responses.get(key) : undefined;
  // While the next response loads, keep showing the previous one.
  const shown = current ?? (searchable && lastKey !== null ? responses.get(lastKey) : undefined);
  const failed = searchable && failedKey === key;
  const loading = searchable && !current && !failed;

  useEffect(() => {
    const open = () => {
      // Start each visit with fresh stock information.
      setResponses(new Map());
      setLastKey(null);
      setFailedKey(null);
      setActive(-1);
      dialogRef.current?.showModal();
      inputRef.current?.select();
    };
    openers.add(open);
    return () => {
      openers.delete(open);
    };
  }, []);

  // Close when the page changes some other way (back button, a link).
  useEffect(() => {
    dialogRef.current?.close();
  }, [pathname]);

  const hasResponse = responses.has(key);
  useEffect(() => {
    if (!searchable || hasResponse || failedKey === key) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(key)}`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error(`Search failed with ${response.status}`);
        const data = (await response.json()) as SearchResponse;
        setResponses((previous) => {
          const next = new Map(previous).set(key, data);
          if (next.size > MAX_CACHED_RESPONSES) next.delete(next.keys().next().value as string);
          return next;
        });
        setLastKey(key);
      } catch {
        // A newer keystroke cancelled this request: nothing to report.
        if (!controller.signal.aborted) setFailedKey(key);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, searchable, hasResponse, failedKey]);

  // ── Options, in keyboard order ─────────────────────────────────────────

  const options: Option[] = [];
  const noResults = searchable && current !== undefined && current.products.length === 0 && current.categories.length === 0;

  if (!searchable || noResults) {
    const shownRecent = searchable ? [] : recent;
    for (const text of shownRecent) options.push({ kind: "query", text, href: searchHref(text) });
    // Skip popular searches already listed as recent ones.
    const recentKeys = new Set(shownRecent.map((text) => text.toLowerCase()));
    for (const text of popularSearches) {
      if (!recentKeys.has(text.toLowerCase())) options.push({ kind: "query", text, href: searchHref(text) });
    }
    for (const link of primaryNav) options.push({ kind: "link", label: link.label, href: link.href });
  } else if (shown && !failed) {
    for (const category of shown.categories) {
      options.push({ kind: "link", label: category.title, href: category.href });
    }
    for (const product of shown.products) {
      options.push({ kind: "product", product, href: `/products/${product.slug}` });
    }
    options.push({ kind: "all", text: parsed.text, href: searchHref(parsed.text) });
  }

  const activeIndex = active < options.length ? active : -1;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  function close() {
    dialogRef.current?.close();
  }

  /**
   * Only searches the shopper actually ran become recent searches; picking a
   * product mid-word would otherwise save fragments like "leat".
   */
  function recordFor(option: Option): string | undefined {
    return option.kind === "query" || option.kind === "all" ? option.text : undefined;
  }

  function choose(option: Option) {
    const record = recordFor(option);
    if (record) addRecentSearch(record);
    close();
    router.push(option.href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      // A search field would otherwise use the first Esc to clear its text.
      event.preventDefault();
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (options.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      const next = activeIndex === -1 ? (step === 1 ? 0 : options.length - 1) : activeIndex + step;
      setActive((next + options.length) % options.length);
    } else if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      choose(options[activeIndex]);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!searchable) {
      inputRef.current?.focus();
      return;
    }
    addRecentSearch(parsed.text);
    close();
    router.push(searchHref(parsed.text));
  }

  function optionProps(option: Option, index: number): OptionLinkProps {
    return {
      id: optionId(index),
      role: "option",
      "aria-selected": index === activeIndex,
      tabIndex: -1,
      href: option.href,
      "data-option-index": index,
      onMouseMove: () => {
        if (index !== activeIndex) setActive(index);
      },
    };
  }

  /** One listener for every suggestion link; the link itself navigates. */
  function onListboxClick(event: MouseEvent<HTMLDivElement>) {
    const element = (event.target as HTMLElement).closest<HTMLElement>("[data-option-index]");
    const option = element ? options[Number(element.dataset.optionIndex)] : undefined;
    if (!option) return;
    const record = recordFor(option);
    if (record) addRecentSearch(record);
    // A modified click opens a new tab: keep the box open here.
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey) close();
  }

  // ── Status for screen readers ──────────────────────────────────────────

  let status = "";
  if (failed) status = "Search is unavailable right now.";
  else if (noResults) status = `No results for ${parsed.text}.`;
  else if (current) {
    const count = current.products.length;
    status = `${count} ${count === 1 ? "product" : "products"} found. Use the up and down arrows to browse.`;
  }

  const indexOf = (option: Option) => options.indexOf(option);
  const queryOptions = options.filter((o): o is Extract<Option, { kind: "query" }> => o.kind === "query");
  const recentOptions = queryOptions.slice(0, searchable ? 0 : recent.length);
  const popularOptions = queryOptions.slice(searchable ? 0 : recent.length);
  const linkOptions = options.filter((o): o is Extract<Option, { kind: "link" }> => o.kind === "link");
  const productOptions = options.filter((o): o is Extract<Option, { kind: "product" }> => o.kind === "product");
  const allOption = options.find((o): o is Extract<Option, { kind: "all" }> => o.kind === "all");
  const showIdle = !searchable || noResults;

  return (
    <dialog
      ref={dialogRef}
      aria-label="Search"
      onClick={(event) => {
        // A click on the backdrop lands on the <dialog> itself.
        if (event.target === event.currentTarget) close();
      }}
      className="m-0 h-dvh max-h-none w-full max-w-none -translate-y-3 bg-paper text-ink opacity-0 transition-[translate,opacity,display,overlay] transition-discrete duration-(--duration-base) ease-luxe backdrop:bg-black/40 open:translate-y-0 open:opacity-100 starting:open:-translate-y-3 starting:open:opacity-0 lg:h-auto lg:max-h-[min(46rem,92dvh)]"
    >
      <div className="flex h-full flex-col lg:max-h-[inherit]">
        <div className="shrink-0 border-b">
          <form
            role="search"
            action="/search"
            onSubmit={onSubmit}
            className="layout-page flex h-header items-center gap-3"
          >
            <SearchIcon className="shrink-0 text-muted" />
            {/* Grows from the icon when the dialog opens: the "expanding" bar. */}
            <div className="max-w-full flex-1 transition-[max-width] duration-(--duration-slow) ease-luxe starting:max-w-0">
              <label htmlFor={`${baseId}-input`} className="sr-only">
                Search products
              </label>
              <input
                ref={inputRef}
                id={`${baseId}-input`}
                type="search"
                name="q"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(-1);
                }}
                onKeyDown={onKeyDown}
                maxLength={SEARCH_MAX_LENGTH}
                placeholder="Search for pieces, materials, colors"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="search"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={options.length > 0}
                aria-controls={listboxId}
                aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
                className="h-11 w-full min-w-0 bg-transparent text-lead outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:appearance-none"
              />
            </div>
            {loading ? (
              <span
                aria-hidden="true"
                className="size-4 shrink-0 animate-spin rounded-full border border-line border-t-ink"
              />
            ) : null}
            {query ? (
              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setActive(-1);
                  inputRef.current?.focus();
                }}
                className="btn btn-ghost btn-sm shrink-0 px-3"
              >
                Clear
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Close search"
              onClick={close}
              className="btn btn-ghost btn-icon btn-sm -mr-2.5 shrink-0"
            >
              <CloseIcon />
            </button>
          </form>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain">
          <p className="sr-only" aria-live="polite">
            {status}
          </p>

          <div
            id={listboxId}
            role="listbox"
            aria-label="Search suggestions"
            onClick={onListboxClick}
            className="layout-page py-6 lg:py-8"
          >
            {failed ? (
              <div className="py-6 text-center">
                <p className="text-body">Search isn&rsquo;t available right now.</p>
                <button type="button" onClick={() => setFailedKey(null)} className="btn btn-secondary btn-sm mt-5">
                  Try again
                </button>
              </div>
            ) : showIdle ? (
              <>
                {noResults ? (
                  <div className="mb-8 border-b pb-6">
                    <p className="text-body">
                      No results for <span className="font-medium">&ldquo;{parsed.text}&rdquo;</span>
                    </p>
                    <p className="mt-1 text-caption text-muted">
                      Check the spelling, or try a broader word such as a material, color or category.
                    </p>
                  </div>
                ) : null}

                <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
                  {recentOptions.length > 0 ? (
                    <div role="group" aria-labelledby={`${baseId}-recent`}>
                      <div className="mb-3 flex items-baseline justify-between gap-4">
                        <h2 id={`${baseId}-recent`} className="eyebrow text-muted">
                          Recent searches
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            clearRecentSearches();
                            inputRef.current?.focus();
                          }}
                          className="text-micro uppercase link-muted"
                        >
                          Clear
                        </button>
                      </div>
                      <ul className="flex flex-col">
                        {recentOptions.map((option) => (
                          <li key={option.text}>
                            <Link
                              {...optionProps(option, indexOf(option))}
                              className="-mx-3 flex items-center gap-3 px-3 py-2 text-caption transition-colors duration-(--duration-fast) aria-selected:bg-surface"
                            >
                              <SearchIcon width={14} height={14} className="shrink-0 text-muted" />
                              {option.text}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div role="group" aria-labelledby={`${baseId}-popular`}>
                    <h2 id={`${baseId}-popular`} className="eyebrow mb-3 text-muted">
                      Popular searches
                    </h2>
                    <ul className="flex flex-col">
                      {popularOptions.map((option) => (
                        <li key={option.text}>
                          <Link
                            {...optionProps(option, indexOf(option))}
                            className="-mx-3 block px-3 py-2 text-caption transition-colors duration-(--duration-fast) aria-selected:bg-surface"
                          >
                            {option.text}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div role="group" aria-labelledby={`${baseId}-shop`}>
                    <h2 id={`${baseId}-shop`} className="eyebrow mb-3 text-muted">
                      Shop by category
                    </h2>
                    <ul className="flex flex-col">
                      {linkOptions.map((option) => (
                        <li key={option.href}>
                          <Link
                            {...optionProps(option, indexOf(option))}
                            className="-mx-3 block px-3 py-2 text-caption transition-colors duration-(--duration-fast) aria-selected:bg-surface"
                          >
                            {option.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <p className="mt-8 border-t pt-5 text-micro text-muted">
                  {choice?.recentSearches
                    ? "Your recent searches are saved on this device only. "
                    : "Recent searches are off. "}
                  <Link href="/legal/cookies" onClick={close} className="link">
                    Privacy settings
                  </Link>
                </p>
              </>
            ) : shown ? (
              <div className="grid gap-8 lg:grid-cols-[14rem_1fr] lg:gap-12">
                {linkOptions.length > 0 ? (
                  <div role="group" aria-labelledby={`${baseId}-categories`}>
                    <h2 id={`${baseId}-categories`} className="eyebrow mb-3 text-muted">
                      Categories
                    </h2>
                    <ul className="flex flex-col">
                      {linkOptions.map((option) => (
                        <li key={option.href}>
                          <Link
                            {...optionProps(option, indexOf(option))}
                            className="-mx-3 block px-3 py-2 text-caption transition-colors duration-(--duration-fast) aria-selected:bg-surface"
                          >
                            <Highlight text={option.label} terms={parsed.terms} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div
                  role="group"
                  aria-labelledby={`${baseId}-products`}
                  className={`${linkOptions.length === 0 ? "lg:col-span-2" : ""} ${loading ? "opacity-60" : ""} transition-opacity duration-(--duration-fast)`}
                >
                  <h2 id={`${baseId}-products`} className="eyebrow mb-3 text-muted">
                    Products
                  </h2>
                  {productOptions.length > 0 ? (
                    <ul className="grid gap-x-8 md:grid-cols-2">
                      {productOptions.map((option) => (
                        <li key={option.product.slug}>
                          <ProductRow
                            {...optionProps(option, indexOf(option))}
                            product={option.product}
                            terms={parsed.terms}
                          />
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-caption text-muted">No products match, but a category does.</p>
                  )}

                  {allOption ? (
                    <Link
                      {...optionProps(allOption, indexOf(allOption))}
                      className="-mx-3 mt-4 flex items-center justify-between gap-4 border-t px-3 pt-4 pb-3 transition-colors duration-(--duration-fast) aria-selected:bg-surface"
                    >
                      <span className="eyebrow">See all results for &ldquo;{allOption.text}&rdquo;</span>
                      <span aria-hidden="true">&rarr;</span>
                    </Link>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </dialog>
  );
}

function ProductRow({
  product,
  terms,
  ...linkProps
}: OptionLinkProps & { product: ProductSuggestion; terms: string[] }) {
  const soldOut = product.stock === "out_of_stock";
  return (
    <Link
      {...linkProps}
      className="-mx-3 flex items-center gap-4 px-3 py-2.5 transition-colors duration-(--duration-fast) aria-selected:bg-surface"
    >
      <div className="media-well aspect-product w-14 shrink-0">
        <Image
          src={product.image.src}
          alt=""
          fill
          sizes="56px"
          className={soldOut ? "opacity-60" : ""}
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-caption">
          <Highlight text={product.name} terms={terms} />
        </p>
        <p className="mt-0.5 truncate text-micro uppercase text-muted">
          {product.category} · {product.color}
        </p>
        <StockBadge status={product.stock} className="mt-1.5" />
      </div>
      <p className="price shrink-0 self-start pt-0.5">{formatPrice(product.price)}</p>
    </Link>
  );
}

/** Bolds the parts of `text` that match the query, as plain React text. */
function Highlight({ text, terms }: { text: string; terms: string[] }) {
  return (
    <>
      {highlightParts(text, terms).map((part, index) =>
        part.match ? (
          <mark key={index} className="bg-transparent font-semibold text-ink">
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </>
  );
}
