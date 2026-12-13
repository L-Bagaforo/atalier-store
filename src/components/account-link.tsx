"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { isAuthPath, signInHref } from "@/lib/sign-up";

/**
 * Link to sign-in that carries the current page as `?next=`, so customers come
 * back to it after signing in or up. The page is read at click time (not with
 * usePathname) so the header stays part of the static shell. Without
 * JavaScript, or on a modified click, it is a plain link to /sign-in.
 */
export function AccountLink({
  className,
  onClick,
  children,
  ...props
}: {
  className?: string;
  onClick?: () => void;
  "aria-label"?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();

  return (
    <Link
      href="/sign-in"
      className={className}
      onClick={onClick}
      onNavigate={(event) => {
        event.preventDefault();
        const here = window.location.pathname + window.location.search;
        // On the account forms themselves, keep whatever they return to.
        const next = isAuthPath(here) ? new URLSearchParams(window.location.search).get("next") : here;
        router.push(signInHref(next === "/" ? null : next));
      }}
      {...props}
    >
      {children}
    </Link>
  );
}
