"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { bagCount, type BagLine, getBagSnapshot, subscribeBag } from "@/lib/bag";
import { BagIcon } from "./icons";

const noLines: BagLine[] = [];

/** Header bag icon with the number of pieces in the bag. */
export function BagLink({ className = "" }: { className?: string }) {
  // The server renders an empty bag; the count appears after hydration.
  const count = bagCount(useSyncExternalStore(subscribeBag, getBagSnapshot, () => noLines));

  return (
    <Link
      href="/bag"
      aria-label={`Shopping bag, ${count} ${count === 1 ? "item" : "items"}`}
      className={`relative ${className}`}
    >
      <BagIcon />
      {count > 0 ? (
        <span
          aria-hidden="true"
          className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-ink px-1 text-[0.625rem] leading-none font-medium text-paper tabular-nums"
        >
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}
