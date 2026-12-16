"use client";

import { useEffect } from "react";
import { addRecentSearch } from "@/lib/privacy";

/**
 * Saves the search shown on /search to recent searches. addRecentSearch does
 * nothing unless the shopper allowed it. Renders nothing.
 */
export function RecordSearch({ text }: { text: string }) {
  useEffect(() => {
    addRecentSearch(text);
  }, [text]);
  return null;
}
