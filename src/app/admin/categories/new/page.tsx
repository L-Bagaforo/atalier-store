import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import { CategoryForm } from "@/components/admin/category-form";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "New category" };

export default function NewCategoryPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <NewCategory />
    </Suspense>
  );
}

async function NewCategory() {
  await requireAdmin();
  return (
    <>
      <AdminPageHeader eyebrow="Catalog" title="New category" back={{ href: "/admin/categories", label: "Categories" }}>
        <p className="mt-4 max-w-prose text-body text-muted">
          New categories start as drafts, hidden from the storefront until published.
        </p>
      </AdminPageHeader>
      <div className="mt-8 max-w-prose">
        <CategoryForm initial={{ title: "", slug: "", sortOrder: "0" }} slugLocked={false} />
      </div>
    </>
  );
}
