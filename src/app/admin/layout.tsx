import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { requireAdmin } from "@/lib/admin";
import { signOut } from "@/lib/auth-actions";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin · Atelier" },
  robots: { index: false, follow: false },
};

/** Sections still to build are listed without links. */
const nav = [
  { label: "Dashboard", href: "/admin" },
  { label: "Products", href: null },
  { label: "Categories", href: null },
] as const;

/**
 * Admin chrome: a static shell plus the signed-in admin's email and sign-out.
 * This layout is NOT the access check for the pages below it: Next.js renders
 * a page separately from its layout and sends it in the RSC payload even if the
 * layout doesn't render it. Each admin page calls requireAdmin() itself.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b">
        <div className="layout-page flex h-header items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Logo className="text-[1.125rem]" />
            <span className="eyebrow text-muted">Admin</span>
          </div>
          <Suspense fallback={<div className="h-4 w-40 animate-pulse bg-surface" />}>
            <AdminAccount />
          </Suspense>
        </div>
      </header>

      <div className="layout-page flex flex-1 flex-col gap-8 py-8 lg:flex-row lg:gap-12">
        <nav aria-label="Admin" className="lg:w-48 lg:shrink-0">
          <ul className="flex gap-6 lg:flex-col lg:gap-4">
            {nav.map((item) => (
              <li key={item.label}>
                {item.href ? (
                  <Link href={item.href} className="link-reveal eyebrow">
                    {item.label}
                  </Link>
                ) : (
                  <span className="eyebrow text-subtle">
                    {item.label} <span className="sr-only">(coming soon)</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </nav>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

async function AdminAccount() {
  const session = await requireAdmin();
  return (
    <div className="flex items-center gap-4">
      <span className="hidden text-caption text-muted sm:inline">{session.user.email}</span>
      <form action={signOut}>
        <button type="submit" className="btn btn-secondary btn-sm">
          Sign out
        </button>
      </form>
    </div>
  );
}
