"use client";

import { useEffect } from "react";
import { removeLinesFromBag } from "@/lib/bag";

/** Takes the pieces of a paid order out of the bag cookie. Renders nothing. */
export function ClearPurchased({ keys }: { keys: string[] }) {
  const signature = keys.join("\n");
  useEffect(() => {
    removeLinesFromBag(signature.split("\n"));
  }, [signature]);
  return null;
}
