"use client";

import { useState } from "react";
import { HeartIcon } from "./icons";

const variants = {
  /** Small icon floating on product imagery. */
  overlay: "btn btn-overlay btn-icon btn-sm",
  /** Square outline button beside a primary action. */
  outline: "btn btn-secondary btn-icon btn-lg",
};

/** Local-only toggle until a wishlist is persisted for signed-in users. */
export function WishlistButton({
  productName,
  variant = "overlay",
  className = "",
}: {
  productName: string;
  variant?: keyof typeof variants;
  className?: string;
}) {
  const [saved, setSaved] = useState(false);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={`Save ${productName} to wishlist`}
      onClick={() => setSaved((value) => !value)}
      className={`${variants[variant]} ${className}`}
    >
      <HeartIcon fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
