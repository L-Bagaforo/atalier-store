"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { type CheckoutNotice, startCheckout } from "@/app/(store)/checkout/actions";
import {
  type BagLine,
  bagLineKey,
  getBagSnapshot,
  MAX_LINE_QUANTITY,
  removeFromBag,
  setBagQuantity,
  subscribeBag,
} from "@/lib/bag";
import { formatPrice, isOneSize, type Product } from "@/lib/products";
import { signInHref } from "@/lib/sign-up";
import { addToWishlist } from "@/lib/wishlist";
import { QuantityStepper } from "../quantity-stepper";

function pieces(count: number) {
  return `${count} ${count === 1 ? "piece" : "pieces"}`;
}

type Row = { line: BagLine; key: string; product: Product; stock: number };

const NOTICES: Record<CheckoutNotice, string> = {
  cancelled: "Checkout cancelled. Nothing was charged, and your pieces are still in your bag.",
  unavailable:
    "Some pieces sold out or have less stock than your bag asked for. Please review your bag and check out again.",
  busy: "Your checkout is still being prepared. Please wait a moment and try again.",
  error: "We couldn't open checkout just now. Nothing was charged; please try again.",
};

function CheckoutButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-describedby="checkout-note"
      className="btn mt-4 w-full lg:mt-6 lg:[--btn-h:3.5rem]"
    >
      {pending ? "Opening secure checkout…" : "Proceed to checkout"}
    </button>
  );
}

/**
 * Bag lines with quantity, remove and move-to-wishlist, plus the order
 * summary. Prices and stock come from the catalog, never from the cookie.
 */
export function BagView({
  products,
  initialLines,
  signedIn,
  checkoutNotice,
}: {
  products: Product[];
  /** The bag as the server read it, shown until the client store hydrates. */
  initialLines: BagLine[];
  /** Signed-out customers create an account before checking out. */
  signedIn: boolean;
  /** Why checkout sent the customer back here, if it did. */
  checkoutNotice?: CheckoutNotice;
}) {
  const stored = useSyncExternalStore(subscribeBag, getBagSnapshot, () => null);
  const lines = stored ?? initialLines;
  const [status, setStatus] = useState("");

  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const rows: Row[] = lines.flatMap((line) => {
    const product = bySlug.get(line.slug);
    if (!product) return [];
    const stock = product.stock.find((entry) => entry.size === line.size)?.stock ?? 0;
    return [{ line, key: bagLineKey(line), product, stock }];
  });
  const available = rows.filter((row) => row.stock > 0);
  const count = available.reduce((sum, row) => sum + row.line.quantity, 0);
  const subtotal = available.reduce((sum, row) => sum + row.product.price * row.line.quantity, 0);
  const totalPieces = rows.reduce((sum, row) => sum + row.line.quantity, 0);
  const hasUnavailable = available.length < rows.length;

  // Stock may have dropped since a line was added. The notice is based on the
  // bag as loaded, so it stays after the effect below corrects the cookie.
  const stockFor = (line: BagLine) =>
    bySlug.get(line.slug)?.stock.find((entry) => entry.size === line.size)?.stock ?? 0;
  const adjusted = initialLines.some((line) => {
    const stock = stockFor(line);
    return stock > 0 && line.quantity > stock;
  });

  useEffect(() => {
    if (!stored) return;
    for (const line of stored) {
      const stock = stockFor(line);
      if (stock > 0 && line.quantity > stock) setBagQuantity(bagLineKey(line), stock);
    }
  });

  function remove(row: Row, moved = false) {
    if (moved) addToWishlist(row.product.slug);
    removeFromBag(row.key);
    setStatus(
      moved ? `${row.product.name} moved to your wishlist.` : `${row.product.name} removed from your bag.`,
    );
  }

  return (
    <>
      <header className="mt-6 mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b pb-6 lg:mb-12">
        <div>
          <p className="eyebrow mb-3 text-muted">Your selection</p>
          <h1 className="text-heading">Shopping bag</h1>
        </div>
        {totalPieces > 0 ? (
          <p className="text-caption text-muted">{pieces(totalPieces)}</p>
        ) : null}
      </header>

      {rows.length === 0 ? (
        <div className="flex flex-col items-center py-section-sm text-center">
          <p className="text-body text-muted">Your bag is empty.</p>
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            <Link href="/new-in" className="btn">
              Discover new arrivals
            </Link>
            <Link href="/wishlist" className="btn btn-secondary">
              View wishlist
            </Link>
          </div>
          <p role="status" className="sr-only">
            {status}
          </p>
        </div>
      ) : (
        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-12 xl:grid-cols-[minmax(0,1fr)_22rem]">
          <div>
            {checkoutNotice ? (
              <p role="status" className="mb-2 border-l-2 border-ink bg-surface px-4 py-3 text-caption">
                {NOTICES[checkoutNotice]}
              </p>
            ) : null}
            {adjusted || hasUnavailable ? (
              <div className="mb-2 flex flex-col gap-1 border-l-2 border-ink bg-surface px-4 py-3 text-caption">
                {adjusted ? <p>Some quantities were updated to match the stock we have.</p> : null}
                {hasUnavailable ? (
                  <p>Sold-out pieces stay in your bag but are not included in your total.</p>
                ) : null}
              </div>
            ) : null}

            <ul className="border-t">
              {rows.map((row, index) => {
                const { line, product, stock } = row;
                const soldOut = stock <= 0;
                const [image] = product.images;
                const href = `/products/${product.slug}`;

                return (
                  <li
                    key={row.key}
                    className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-4 border-b py-6 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-x-6"
                  >
                    <Link href={href} className="self-start">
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
                          ) : null}
                          <h2 className="text-caption">
                            <Link href={href} className="link-reveal">
                              {product.name}
                            </Link>
                          </h2>
                          <p className="text-caption text-muted">
                            {product.color}
                            {isOneSize(product) ? "" : ` · Size ${line.size}`}
                          </p>
                          {line.quantity > 1 && !soldOut ? (
                            <p className="text-caption text-muted">{formatPrice(product.price)} each</p>
                          ) : null}
                        </div>
                        <p className={`price shrink-0 ${soldOut ? "text-muted line-through" : ""}`}>
                          {formatPrice(product.price * line.quantity)}
                        </p>
                      </div>

                      {soldOut ? (
                        <p className="text-caption text-muted">
                          {isOneSize(product)
                            ? "This piece is no longer available online."
                            : `Size ${line.size} is no longer available online.`}
                        </p>
                      ) : (
                        <div className="flex flex-col items-start gap-2">
                          <QuantityStepper
                            label={product.name}
                            value={Math.min(line.quantity, stock)}
                            max={Math.min(stock, MAX_LINE_QUANTITY)}
                            onChange={(quantity) => setBagQuantity(row.key, quantity)}
                          />
                          {stock <= MAX_LINE_QUANTITY && line.quantity >= stock ? (
                            <p className="text-caption text-muted">
                              {stock === 1 ? "Last one available" : `Only ${stock} available`}
                            </p>
                          ) : null}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                        <button
                          type="button"
                          onClick={() => remove(row, true)}
                          className="link-muted text-caption"
                        >
                          Move to wishlist
                        </button>
                        <button type="button" onClick={() => remove(row)} className="link-muted text-caption">
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <aside
            aria-labelledby="summary-title"
            className="sticky bottom-0 z-30 -mx-gutter mt-8 border-t bg-paper/95 px-gutter py-4 backdrop-blur-sm lg:top-[calc(var(--header-h)+3rem)] lg:bottom-auto lg:mx-0 lg:mt-0 lg:border lg:bg-paper lg:p-6"
          >
            <h2 id="summary-title" className="eyebrow hidden lg:block">
              Order summary
            </h2>

            <dl className="flex flex-col gap-2 text-caption lg:mt-5">
              <div className="hidden justify-between gap-4 lg:flex">
                <dt className="text-muted">Subtotal · {pieces(count)}</dt>
                <dd className="price">{formatPrice(subtotal)}</dd>
              </div>
              <div className="hidden justify-between gap-4 lg:flex">
                <dt className="text-muted">Shipping</dt>
                <dd>Complimentary</dd>
              </div>
              <div className="flex items-baseline justify-between gap-4 lg:mt-3 lg:border-t lg:pt-5">
                <dt className="eyebrow">Total</dt>
                <dd className="price text-lead">{formatPrice(subtotal)}</dd>
              </div>
            </dl>
            <p className="mt-1 hidden text-micro uppercase text-muted lg:block">
              Shipping and duties included
            </p>

            {!signedIn && count > 0 ? (
              <Link
                href={signInHref("/bag")}
                aria-describedby="checkout-note"
                className="btn mt-4 w-full lg:mt-6 lg:[--btn-h:3.5rem]"
              >
                Proceed to checkout
              </Link>
            ) : signedIn && count > 0 ? (
              // Sends nothing: the server reads the bag cookie and the prices itself.
              <form action={startCheckout}>
                <CheckoutButton />
              </form>
            ) : (
              <button
                type="button"
                disabled
                aria-describedby="checkout-note"
                className="btn mt-4 w-full lg:mt-6 lg:[--btn-h:3.5rem]"
              >
                Proceed to checkout
              </button>
            )}
            <p id="checkout-note" className="mt-2 text-center text-caption text-muted">
              {count === 0
                ? "Only sold-out pieces are in your bag."
                : signedIn
                  ? "Secure payment with Stripe. Sold-out pieces are left out."
                  : "Sign in or create an account first."}
            </p>

            <ul className="mt-6 hidden flex-col gap-2 border-t pt-5 text-caption text-muted lg:flex">
              <li>Complimentary express shipping and returns</li>
              <li>Signature gift wrapping on every order</li>
            </ul>

            <p role="status" className="sr-only">
              {status}
            </p>
          </aside>
        </div>
      )}
    </>
  );
}
