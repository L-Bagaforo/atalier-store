"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CloseIcon } from "@/components/icons";
import { WELCOME_COOKIE } from "@/lib/welcome";

function takeWelcomeCookie(): string | null {
  const entry = document.cookie.split("; ").find((part) => part.startsWith(`${WELCOME_COOKIE}=`));
  if (!entry) return null;
  // Delete it straight away, so a refresh doesn't show the note again.
  document.cookie = `${WELCOME_COOKIE}=; path=/; max-age=0; samesite=lax`;
  try {
    return decodeURIComponent(entry.slice(WELCOME_COOKIE.length + 1)) || null;
  } catch {
    return null;
  }
}

/**
 * "Welcome back" note under the header, shown once right after sign-in. The
 * sign-in action leaves a short-lived cookie; this reads and deletes it.
 */
export function WelcomeBanner() {
  const [name, setName] = useState<string | null>(null);
  // The header stays mounted when sign-in redirects within the store, so look
  // for the cookie again on every navigation, not only on first load.
  const pathname = usePathname();

  useEffect(() => {
    const welcome = takeWelcomeCookie();
    // The cookie only exists in the browser, so it is read after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (welcome) setName(welcome);
  }, [pathname]);

  if (!name) return null;

  return (
    <div role="status" className="border-t bg-surface">
      <div className="layout-page flex items-center justify-between gap-4 py-3">
        <p className="text-caption">
          Welcome back, {name}. <span className="text-muted">You&rsquo;re signed in.</span>
        </p>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => setName(null)}
          className="btn btn-ghost btn-icon btn-sm -mr-2.5"
        >
          <CloseIcon width={16} height={16} />
        </button>
      </div>
    </div>
  );
}
