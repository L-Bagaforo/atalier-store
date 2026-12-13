"use client";

import { useSyncExternalStore } from "react";
import { getWishlistSnapshot, subscribeWishlist, toggleWishlist } from "@/lib/wishlist";
import { HeartIcon } from "./icons";

const variants = {
  /** Small icon floating on product imagery. */
  overlay: "btn btn-overlay btn-icon btn-sm",
  /** Square outline button beside a primary action. */
  outline: "btn btn-secondary btn-icon btn-lg",
};

const noSlugs: string[] = [];

/** Saves to the cookie-backed wishlist shown at /wishlist. */
export function WishlistButton({
  productSlug,
  productName,
  variant = "overlay",
  className = "",
}: {
  productSlug: string;
  productName: string;
  variant?: keyof typeof variants;
  className?: string;
}) {
  // The server renders every heart empty; saved state appears after hydration.
  const slugs = useSyncExternalStore(subscribeWishlist, getWishlistSnapshot, () => noSlugs);
  const saved = slugs.includes(productSlug);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Save ${productName} to wishlist`}
      onClick={() => toggleWishlist(productSlug)}
      className={`${variants[variant]} ${className}`}
    >
      <HeartIcon fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
