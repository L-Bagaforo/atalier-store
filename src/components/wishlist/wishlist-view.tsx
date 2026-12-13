"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  formatPrice,
  isOneSize,
  ONE_SIZE,
  type Product,
  stockStatus,
  totalStock,
} from "@/lib/products";
import {
  addToBag as addLinesToBag,
  type BagLine,
  getBagSnapshot,
  MAX_LINE_QUANTITY,
  subscribeBag,
} from "@/lib/bag";
import { getWishlistSnapshot, removeFromWishlist, subscribeWishlist } from "@/lib/wishlist";
import { StockIndicator } from "../product/stock-indicator";
import { QuantityStepper } from "../quantity-stepper";

const noBagLines: BagLine[] = [];

type Line = { size: string | null; quantity: number };

function defaultLine(product: Product): Line {
  return { size: isOneSize(product) ? ONE_SIZE : null, quantity: 1 };
}

function maxQuantity(product: Product, size: string | null): number {
  const available = size
    ? (product.stock.find((entry) => entry.size === size)?.stock ?? 0)
    : Math.max(0, ...product.stock.map((entry) => entry.stock));
  return Math.min(MAX_LINE_QUANTITY, available);
}

function pieces(count: number) {
  return `${count} ${count === 1 ? "piece" : "pieces"}`;
}

/**
 * Saved products with per-item size and quantity, selection, and add-to-bag.
 */
export function WishlistView({ products }: { products: Product[] }) {
  const router = useRouter();
  // null while hydrating: show what the server rendered from the same cookie.
  const savedSlugs = useSyncExternalStore(subscribeWishlist, getWishlistSnapshot, () => null);
  const visible = savedSlugs ? products.filter((p) => savedSlugs.includes(p.slug)) : products;
  const available = visible.filter((p) => totalStock(p) > 0);

  const [lines, setLines] = useState<Record<string, Line>>({});
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [needsSize, setNeedsSize] = useState<ReadonlySet<string>>(new Set());
  const [status, setStatus] = useState("");
  const bagLines = useSyncExternalStore(subscribeBag, getBagSnapshot, () => noBagLines);

  // A product saved elsewhere on the page (e.g. from suggestions) needs a fresh server render.
  const refreshedFor = useRef(new Set<string>());
  useEffect(() => {
    const known = new Set(products.map((p) => p.slug));
    const missing = savedSlugs?.filter((s) => !known.has(s) && !refreshedFor.current.has(s)) ?? [];
    if (missing.length === 0) return;
    missing.forEach((s) => refreshedFor.current.add(s));
    router.refresh();
  }, [savedSlugs, products, router]);

  const lineFor = (product: Product) => lines[product.slug] ?? defaultLine(product);
  const selectedAvailable = available.filter((p) => selected.has(p.slug));
  const allSelected = available.length > 0 && selectedAvailable.length === available.length;
  const selectedTotal = selectedAvailable.reduce((sum, p) => sum + p.price * lineFor(p).quantity, 0);

  function updateLine(product: Product, change: Partial<Line>) {
    const next = { ...lineFor(product), ...change };
    next.quantity = Math.max(1, Math.min(next.quantity, maxQuantity(product, next.size) || 1));
    setLines((current) => ({ ...current, [product.slug]: next }));
    if (change.size) {
      setNeedsSize((current) => {
        const copy = new Set(current);
        copy.delete(product.slug);
        return copy;
      });
    }
  }

  function toggleSelected(slug: string) {
    setSelected((current) => {
      const copy = new Set(current);
      if (copy.has(slug)) copy.delete(slug);
      else copy.add(slug);
      return copy;
    });
  }

  function addToBag(items: Product[]) {
    const ready = items.filter((p) => lineFor(p).size);
    const missing = items.filter((p) => !lineFor(p).size);

    const requested = ready.reduce((sum, p) => sum + lineFor(p).quantity, 0);
    const count = addLinesToBag(
      ready.map((p) => {
        const { size, quantity } = lineFor(p);
        const max = p.stock.find((entry) => entry.size === size)?.stock ?? 0;
        return { slug: p.slug, size: size!, quantity, max };
      }),
    );
    setNeedsSize(new Set(missing.map((p) => p.slug)));

    const parts = [];
    if (count > 0) parts.push(`${pieces(count)} added to your bag.`);
    if (count < requested) {
      parts.push(
        count > 0
          ? "Some quantities were limited by available stock."
          : "Your bag already holds all the available stock of these pieces.",
      );
    }
    if (missing.length > 0) {
      parts.push(
        `Select a size for ${missing.length === 1 ? missing[0].name : `${missing.length} pieces`}${count > 0 ? " to add the rest" : ""}.`,
      );
    }
    setStatus(parts.join(" "));
  }

  function remove(slugs: string[]) {
    removeFromWishlist(slugs);
    setSelected((current) => new Set([...current].filter((s) => !slugs.includes(s))));
    setStatus(slugs.length === 1 ? "Removed from your wishlist." : `${pieces(slugs.length)} removed.`);
  }

  return (
    <>
      <header className="mt-6 mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b pb-6 lg:mb-12">
        <div>
          <p className="eyebrow mb-3 text-muted">Saved for later</p>
          <h1 className="text-heading">Wishlist</h1>
        </div>
        {visible.length > 0 ? <p className="text-caption text-muted">{pieces(visible.length)}</p> : null}
      </header>

      {visible.length === 0 ? (
        <div className="flex flex-col items-center py-section-sm text-center">
          <p className="text-body text-muted">
            Your wishlist is empty. Tap the heart on any piece to save it here.
          </p>
          <Link href="/new-in" className="btn btn-secondary mt-8">
            Discover new arrivals
          </Link>
          <p role="status" className="sr-only">
            {status}
          </p>
        </div>
      ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-12 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
              <label
                className={`flex items-center gap-3 text-caption ${available.length === 0 ? "text-subtle" : "cursor-pointer"}`}
              >
                <input
                  type="checkbox"
                  checked={allSelected}
                  disabled={available.length === 0}
                  onChange={() =>
                    setSelected(allSelected ? new Set() : new Set(available.map((p) => p.slug)))
                  }
                  className="size-4 accent-ink"
                />
                Select all available ({available.length})
              </label>
              {selectedAvailable.length > 0 ? (
                <button
                  type="button"
                  onClick={() => remove(selectedAvailable.map((p) => p.slug))}
                  className="link-muted text-caption"
                >
                  Remove selected
                </button>
              ) : null}
            </div>

            <ul>
              {visible.map((product, index) => {
                const soldOut = stockStatus(totalStock(product)) === "out_of_stock";
                const line = lineFor(product);
                const shownStock =
                  line.size && !soldOut
                    ? (product.stock.find((entry) => entry.size === line.size)?.stock ?? 0)
                    : totalStock(product);
                const inBag = bagLines.filter((entry) => entry.slug === product.slug);
                const [image] = product.images;
                const sizeError = needsSize.has(product.slug);
                const sizeId = `size-${product.slug}`;

                return (
                  <li
                    key={product.slug}
                    className="grid grid-cols-[auto_6.5rem_minmax(0,1fr)] gap-x-4 border-b py-6 sm:grid-cols-[auto_9rem_minmax(0,1fr)] sm:gap-x-6"
                  >
                    <input
                      type="checkbox"
                      aria-label={`Select ${product.name}`}
                      checked={!soldOut && selected.has(product.slug)}
                      disabled={soldOut}
                      onChange={() => toggleSelected(product.slug)}
                      className="mt-1 size-4 cursor-pointer accent-ink disabled:cursor-not-allowed"
                    />

                    <Link href={`/products/${product.slug}`} className="self-start">
                      <div className="media-well aspect-product">
                        <Image
                          src={image.src}
                          alt={image.alt}
                          fill
                          sizes="(min-width: 640px) 9rem, 6.5rem"
                          preload={index < 2}
                          className={soldOut ? "opacity-70 grayscale" : ""}
                        />
                        {soldOut ? (
                          <span aria-hidden="true" className="absolute inset-x-0 top-1/2 h-px bg-ink" />
                        ) : null}
                      </div>
                    </Link>

                    <div className="flex min-w-0 flex-col gap-4">
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
                        <div className="flex min-w-0 flex-col gap-1">
                          {soldOut ? (
                            <p className="text-micro uppercase text-muted">Sold out</p>
                          ) : product.badge ? (
                            <p className="text-micro uppercase text-muted">{product.badge}</p>
                          ) : null}
                          <h2 className="text-caption">
                            <Link href={`/products/${product.slug}`} className="link-reveal">
                              {product.name}
                            </Link>
                          </h2>
                          <p className="text-caption text-muted">{product.color}</p>
                        </div>
                        <p className={`price shrink-0 ${soldOut ? "text-muted" : ""}`}>
                          {formatPrice(product.price)}
                        </p>
                      </div>

                      <StockIndicator
                        status={stockStatus(shownStock)}
                        count={shownStock}
                        detail={line.size && !isOneSize(product) && !soldOut ? `Size ${line.size}` : undefined}
                      />

                      {soldOut ? null : (
                        <div className="flex flex-wrap items-end gap-3">
                          {isOneSize(product) ? null : (
                            <div className="w-32">
                              <label htmlFor={sizeId} className="sr-only">
                                Size for {product.name}
                              </label>
                              <select
                                id={sizeId}
                                value={line.size ?? ""}
                                aria-invalid={sizeError}
                                aria-describedby={sizeError ? `${sizeId}-error` : undefined}
                                onChange={(event) => updateLine(product, { size: event.target.value })}
                                className="field cursor-pointer text-caption"
                              >
                                <option value="" disabled>
                                  Select size
                                </option>
                                {product.stock.map((entry) => (
                                  <option key={entry.size} value={entry.size} disabled={entry.stock <= 0}>
                                    {entry.size}
                                    {entry.stock <= 0 ? " (sold out)" : ""}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                          <QuantityStepper
                            label={product.name}
                            value={line.quantity}
                            max={maxQuantity(product, line.size)}
                            onChange={(quantity) => updateLine(product, { quantity })}
                          />
                        </div>
                      )}

                      {sizeError ? (
                        <p id={`${sizeId}-error`} className="-mt-2 text-caption text-error">
                          Please select a size.
                        </p>
                      ) : null}

                      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
                        {soldOut ? (
                          <Link href="/appointments" className="btn btn-secondary btn-sm">
                            Contact a client advisor
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() => addToBag([product])}
                            className="btn btn-sm"
                          >
                            Add to bag
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => remove([product.slug])}
                          className="link-muted text-caption"
                        >
                          Remove
                        </button>
                      </div>

                      {inBag.length > 0 ? (
                        <p className="text-caption text-muted">
                          In your{" "}
                          <Link href="/bag" className="link">
                            bag
                          </Link>
                          :{" "}
                          {inBag
                            .map((entry) =>
                              isOneSize(product) ? entry.quantity : `${entry.quantity} × size ${entry.size}`,
                            )
                            .join(", ")}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <aside
            aria-label="Wishlist summary"
            className="sticky bottom-0 z-30 -mx-gutter mt-8 border-t bg-paper/95 px-gutter py-4 backdrop-blur-sm lg:top-[calc(var(--header-h)+3rem)] lg:bottom-auto lg:mx-0 lg:mt-0 lg:border lg:bg-paper lg:p-6"
          >
            <h2 className="eyebrow hidden lg:block">Summary</h2>
            <dl className="flex items-baseline justify-between gap-4 text-caption lg:mt-5 lg:border-b lg:pb-5">
              <dt className="text-muted">
                {selectedAvailable.length > 0
                  ? `${pieces(selectedAvailable.length)} selected`
                  : "No pieces selected"}
              </dt>
              <dd className="price">{formatPrice(selectedTotal)}</dd>
            </dl>

            <div className="mt-4 grid grid-cols-2 gap-2 lg:mt-5 lg:grid-cols-1">
              <button
                type="button"
                disabled={selectedAvailable.length === 0}
                onClick={() => addToBag(selectedAvailable)}
                className="btn btn-sm [--btn-px:0.75rem] lg:[--btn-h:3.5rem]"
              >
                Add selected
              </button>
              <button
                type="button"
                disabled={available.length === 0}
                onClick={() => addToBag(available)}
                className="btn btn-secondary btn-sm [--btn-px:0.75rem] lg:[--btn-h:3.5rem]"
              >
                Add all to bag
              </button>
            </div>

            <p role="status" className="mt-3 min-h-[1.45em] text-caption text-muted">
              {status}
            </p>
            <p className="mt-2 hidden text-micro uppercase text-muted lg:block">
              Sold-out pieces are not added
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
