import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import { StatusBadge } from "@/components/admin/status-badge";
import { listAdminCategories } from "@/db/queries/admin-catalog";
import { requireAdmin } from "@/lib/admin";
import { adminHref } from "@/lib/admin-catalog";

export const metadata: Metadata = { title: "Categories" };

export default function AdminCategoriesPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Categories />
    </Suspense>
  );
}

async function Categories() {
  await requireAdmin();
  const rows = await listAdminCategories();

  return (
    <>
      <AdminPageHeader
        eyebrow="Catalog"
        title="Categories"
        actions={
          <Link href="/admin/categories/new" className="btn btn-sm">
            New category
          </Link>
        }
      />

      {rows.length === 0 ? (
        <p className="py-section-sm text-center text-body text-muted">No categories yet.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left">
            <thead>
              <tr className="border-b">
                <th scope="col" className="eyebrow py-3 pr-4 font-medium text-muted">
                  Category
                </th>
                <th scope="col" className="eyebrow py-3 pr-4 text-right font-medium text-muted">
                  Products
                </th>
                <th scope="col" className="eyebrow py-3 pr-4 text-right font-medium text-muted">
                  Order
                </th>
                <th scope="col" className="eyebrow py-3 font-medium text-muted">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b">
                  <td className="py-4 pr-4">
                    <Link href={`/admin/categories/${row.id}`} className="link-reveal text-caption">
                      {row.title}
                    </Link>
                    <p className="text-micro text-muted">/categories/{row.slug}</p>
                  </td>
                  <td className="py-4 pr-4 text-right text-caption tabular-nums">
                    <Link
                      href={adminHref("/admin/products", { category: row.slug })}
                      className="link-muted"
                      aria-label={`${row.productCount} products in ${row.title}, ${row.activeCount} active`}
                    >
                      {row.activeCount} / {row.productCount}
                    </Link>
                  </td>
                  <td className="py-4 pr-4 text-right text-caption tabular-nums text-muted">{row.sortOrder}</td>
                  <td className="py-4">
                    <StatusBadge status={row.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-4 text-caption text-muted">Products: active / total.</p>
        </div>
      )}
    </>
  );
}
