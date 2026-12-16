import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import { AdminPageHeader } from "@/components/admin/page-header";
import { countProductsByStatus, countStockAlerts } from "@/db/queries/admin-catalog";
import { requireAdmin } from "@/lib/admin";
import { adminHref } from "@/lib/admin-catalog";
import { LOW_STOCK_THRESHOLD } from "@/lib/products";

export const metadata: Metadata = { title: "Dashboard" };

/**
 * Every admin page checks for itself: the layout's check does not stop a page
 * from rendering or from being sent in the RSC payload.
 */
export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  await requireAdmin();
  const [counts, alerts] = await Promise.all([countProductsByStatus(), countStockAlerts()]);

  const tiles = [
    { label: "Live products", value: counts.active, href: adminHref("/admin/products", { status: "active" }) },
    { label: "Drafts", value: counts.draft, href: adminHref("/admin/products", { status: "draft" }) },
    {
      label: "Sold out",
      value: alerts.out,
      note: "Live products with no stock",
      href: adminHref("/admin/products", { status: "active", stock: "out" }),
    },
    {
      label: "Low stock",
      value: alerts.low,
      note: `A size at ${LOW_STOCK_THRESHOLD} or fewer`,
      href: adminHref("/admin/products", { status: "active", stock: "low" }),
    },
  ];

  return (
    <>
      <AdminPageHeader
        eyebrow="Atelier admin"
        title="Dashboard"
        actions={
          <Link href="/admin/products/new" className="btn btn-sm">
            New product
          </Link>
        }
      />
      <ul className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((tile) => (
          <li key={tile.label} className="overflow-hidden rounded-lg border bg-paper">
            <Link href={tile.href} className="group flex h-full flex-col p-6 hover:bg-surface">
              <span className="eyebrow text-muted">{tile.label}</span>
              <span className="mt-4 text-heading tabular-nums">{tile.value}</span>
              {tile.note ? <span className="mt-2 text-caption text-muted">{tile.note}</span> : null}
              <span className="mt-auto pt-4 text-caption link-reveal self-start">View products</span>
            </Link>
          </li>
        ))}
      </ul>
      {counts.archived > 0 ? (
        <p className="mt-6 text-caption text-muted">
          {counts.archived} archived {counts.archived === 1 ? "product" : "products"} hidden from the storefront.{" "}
          <Link href={adminHref("/admin/products", { status: "archived" })} className="link">
            View archive
          </Link>
        </p>
      ) : null}
    </>
  );
}
