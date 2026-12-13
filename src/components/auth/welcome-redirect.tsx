"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** How long the welcome message stays before moving on. */
const REDIRECT_DELAY_MS = 2500;

function destinationLabel(to: string) {
  if (to === "/") return "Taking you to the homepage…";
  if (to === "/bag" || to.startsWith("/bag?")) return "Taking you back to your bag…";
  return "Taking you back to where you were…";
}

/**
 * Short welcome after creating an account, then a redirect to `next` (the page
 * they came from) or the homepage. The link covers the impatient and no-JS.
 */
export function WelcomeRedirect({ name, next }: { name: string; next: string | null }) {
  const router = useRouter();
  const to = next ?? "/";

  useEffect(() => {
    const timer = window.setTimeout(() => router.replace(to), REDIRECT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [router, to]);

  return (
    <div role="status" className="flex flex-col items-start gap-6">
      <div>
        <p className="text-title">Welcome to Atelier, {name}.</p>
        <p className="mt-2 text-body text-muted">Your account is ready. {destinationLabel(to)}</p>
      </div>
      <Link href={to} replace className="btn">
        Continue now
      </Link>
    </div>
  );
}
