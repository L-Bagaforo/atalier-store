"use client";

import { useId } from "react";
import {
  clearRecentSearches,
  RECENT_SEARCH_DAYS,
  RECENT_SEARCH_LIMIT,
  setPrivacyChoice,
  usePrivacyChoice,
  useRecentSearches,
} from "@/lib/privacy";

/** The optional storage switch and saved searches, on /legal/cookies. */
export function PrivacySettings() {
  const choice = usePrivacyChoice();
  const recent = useRecentSearches();
  const id = useId();
  const enabled = choice?.recentSearches === true;

  return (
    <div className="border">
      <div className="flex items-start justify-between gap-6 p-5 sm:p-6">
        <div>
          <h3 id={`${id}-label`} className="text-body font-medium">
            Recent searches
          </h3>
          <p id={`${id}-description`} className="mt-1 text-caption text-muted">
            Remembers your last {RECENT_SEARCH_LIMIT} searches on this device for {RECENT_SEARCH_DAYS}{" "}
            days, so they appear when you open search. Stored in your browser only; never sent to us.
            Turning this off deletes them.
          </p>
          <p className="mt-3 text-micro uppercase text-muted" aria-live="polite">
            {choice === undefined
              ? " "
              : choice === null
                ? "Not chosen yet: off"
                : enabled
                  ? "On"
                  : "Off"}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-labelledby={`${id}-label`}
          aria-describedby={`${id}-description`}
          disabled={choice === undefined}
          onClick={() => setPrivacyChoice({ recentSearches: !enabled })}
          className="relative mt-1 h-6 w-11 shrink-0 cursor-pointer rounded-full border border-ink bg-paper transition-colors duration-(--duration-base) ease-luxe aria-checked:bg-ink disabled:cursor-wait disabled:opacity-50"
        >
          <span
            aria-hidden="true"
            className={`absolute top-0.5 left-0.5 size-4 rounded-full transition-[translate,background-color] duration-(--duration-base) ease-luxe ${enabled ? "translate-x-5 bg-paper" : "bg-ink"}`}
          />
        </button>
      </div>

      {enabled ? (
        <div className="border-t p-5 sm:p-6">
          {recent.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <ul className="flex flex-wrap gap-2" aria-label="Saved searches">
                {recent.map((text) => (
                  <li key={text} className="bg-surface px-3 py-1.5 text-caption">
                    {text}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={clearRecentSearches} className="btn btn-secondary btn-sm">
                Clear searches
              </button>
            </div>
          ) : (
            <p className="text-caption text-muted">No searches saved yet.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
