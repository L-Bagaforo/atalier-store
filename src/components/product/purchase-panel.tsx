"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { addToBag as addLinesToBag } from "@/lib/bag";
import { ONE_SIZE, type SizeStock, stockStatus } from "@/lib/products";
import { WishlistButton } from "../wishlist-button";
import { StockIndicator } from "./stock-indicator";

/**
 * Stock state, size selection and add-to-bag.
 */
export function PurchasePanel({
  productSlug,
  productName,
  color,
  stock,
}: {
  productSlug: string;
  productName: string;
  color: string;
  /** Stock per size, in display order. */
  stock: SizeStock[];
}) {
  const oneSize = stock.length === 1 && stock[0].size === ONE_SIZE;
  const [selectedSize, setSelectedSize] = useState<string | null>(oneSize ? ONE_SIZE : null);
  const [needsSize, setNeedsSize] = useState(false);
  const [addedSize, setAddedSize] = useState<string | null>(null);
  const [atLimit, setAtLimit] = useState(false);
  const errorId = useId();

  const total = stock.reduce((sum, entry) => sum + entry.stock, 0);
  const selected = stock.find((entry) => entry.size === selectedSize);
  const shown = selected ?? { size: null, stock: total };
  const soldOut = total <= 0;

  function addToBag() {
    if (!selected) {
      setNeedsSize(true);
      return;
    }
    const added = addLinesToBag([
      { slug: productSlug, size: selected.size, quantity: 1, max: selected.stock },
    ]);
    setAddedSize(selected.size);
    setAtLimit(added === 0);
  }

  return (
    <div className="flex flex-col gap-8">
      <StockIndicator
        status={stockStatus(shown.stock)}
        count={shown.stock}
        detail={selected && !oneSize ? `Size ${selected.size}` : undefined}
      />

      <p className="text-caption">
        <span className="text-muted">Color:</span> {color}
      </p>

      {oneSize ? null : (
        <fieldset aria-describedby={needsSize ? errorId : undefined}>
          <div className="mb-3 flex items-baseline justify-between">
            <legend className="eyebrow">Select size</legend>
            <Link href="/size-guide" className="link text-caption text-muted">
              Size guide
            </Link>
          </div>

          <div className="grid grid-cols-[repeat(auto-fill,minmax(4.25rem,1fr))] gap-2">
            {stock.map((entry) => {
              const unavailable = entry.stock <= 0;
              return (
                <label
                  key={entry.size}
                  className={`relative flex h-12 cursor-pointer items-center justify-center border text-caption transition-colors duration-(--duration-fast) ease-luxe ${unavailable ? "" : "hover:border-ink"} has-checked:border-ink has-checked:bg-ink has-checked:text-paper has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:text-subtle has-disabled:line-through has-focus-visible:outline has-focus-visible:outline-offset-2 has-focus-visible:outline-ink`}
                >
                  <input
                    type="radio"
                    name="size"
                    value={entry.size}
                    disabled={unavailable}
                    checked={selectedSize === entry.size}
                    onChange={() => {
                      setSelectedSize(entry.size);
                      setNeedsSize(false);
                      setAddedSize(null);
                    }}
                    className="sr-only"
                  />
                  {entry.size}
                  {unavailable ? <span className="sr-only">, sold out</span> : null}
                </label>
              );
            })}
          </div>

          {needsSize ? (
            <p id={errorId} role="alert" className="mt-3 text-caption text-error">
              Please select a size.
            </p>
          ) : null}
        </fieldset>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          {soldOut ? (
            <button type="button" disabled className="btn btn-lg flex-1">
              Sold out
            </button>
          ) : (
            <button type="button" onClick={addToBag} className="btn btn-lg flex-1">
              {addedSize ? "Added to bag" : "Add to bag"}
            </button>
          )}
          <WishlistButton productSlug={productSlug} productName={productName} variant="outline" />
        </div>

        <p role="status" className="min-h-[1.45em] text-caption text-muted">
          {addedSize ? (
            <>
              {atLimit
                ? "Your bag already holds all we have of this piece in this size. "
                : `${productName}${oneSize ? "" : `, size ${addedSize}`} is in your bag. `}
              <Link href="/bag" className="link text-ink">
                View bag
              </Link>
            </>
          ) : soldOut ? (
            "This piece is currently unavailable online."
          ) : null}
        </p>

        {soldOut ? (
          <Link href="/appointments" className="btn btn-secondary btn-lg w-full">
            Contact a client advisor
          </Link>
        ) : null}
      </div>
    </div>
  );
}
