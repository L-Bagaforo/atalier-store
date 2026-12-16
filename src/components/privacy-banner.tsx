"use client";

import Link from "next/link";
import { setPrivacyChoice, usePrivacyChoice } from "@/lib/privacy";

/**
 * Tells shoppers what this site keeps on their device and asks before saving
 * anything optional (today: recent searches). Shown until they choose; the
 * choice can be changed at any time on /legal/cookies. Both buttons carry the
 * same weight, and browsing works the same whichever is picked.
 */
export function PrivacyBanner() {
  const choice = usePrivacyChoice();
  // undefined: not known until hydration. Don't flash the banner for people who already chose.
  if (choice !== null) return null;

  return (
    <section
      aria-labelledby="privacy-banner-title"
      className="fixed inset-x-0 bottom-0 z-30 border-t bg-paper shadow-[0_-8px_24px_rgb(0_0_0/0.06)]"
    >
      <div className="layout-page flex flex-col gap-4 py-5 md:flex-row md:items-center md:justify-between md:gap-10">
        <div className="max-w-3xl">
          <h2 id="privacy-banner-title" className="eyebrow">
            Your privacy
          </h2>
          <p className="mt-2 text-caption text-muted">
            Your bag, wishlist and sign-in use essential cookies so the site works. With your
            permission, we&rsquo;ll also remember your last few searches on this device, to help you
            pick up where you left off. They never leave your browser, and you can clear them or
            change your mind at any time.{" "}
            <Link href="/legal/cookies" className="link text-ink">
              Privacy settings
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <button
            type="button"
            onClick={() => setPrivacyChoice({ recentSearches: false })}
            className="btn btn-secondary btn-sm flex-1 md:flex-none"
          >
            No thanks
          </button>
          <button
            type="button"
            onClick={() => setPrivacyChoice({ recentSearches: true })}
            className="btn btn-sm flex-1 md:flex-none"
          >
            Allow
          </button>
        </div>
      </div>
    </section>
  );
}
