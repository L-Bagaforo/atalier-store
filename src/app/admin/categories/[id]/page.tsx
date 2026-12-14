import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { setCategoryStatus } from "@/app/admin/categories/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import { CategoryForm } from "@/components/admin/category-form";
import { FormNotice } from "@/components/admin/form-parts";
import { StatusBadge } from "@/components/admin/status-badge";
import { StatusControls } from "@/components/admin/status-controls";
import { getAdminCategory } from "@/db/queries/admin-catalog";
import { requireAdmin } from "@/lib/admin";
import { adminHref } from "@/lib/admin-catalog";
import { primaryNav } from "@/lib/catalog";
import { categoryHref } from "@/lib/products";

export const metadata: Metadata = { title: "Edit category" };

export default function EditCategoryPage({ params, searchParams }: PageProps<"/admin/categories/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <EditCategory params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EditCategory({ params, searchParams }: PageProps<"/admin/categories/[id]">) {
  await requireAdmin();
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [category, query] = await Promise.all([getAdminCategory(id), searchParams]);
  if (!category) notFound();

  // The header navigation is editorial content in src/lib/catalog.ts, not the database.
  const inNav = primaryNav.some((link) => link.href === categoryHref(category.slug));

  return (
    <>
      <AdminPageHeader
        eyebrow="Category"
        title={category.title}
        back={{ href: "/admin/categories", label: "Categories" }}
        actions={
          <Link href={adminHref("/admin/products", { category: category.slug })} className="btn btn-ghost btn-sm">
            View products
          </Link>
        }
      >
        <div className="mt-4">
          <StatusBadge status={category.status} />
        </div>
      </AdminPageHeader>

      {query.created ? (
        <div className="mt-6">
          <FormNotice tone="success">Draft created. Publish it once it has products.</FormNotice>
        </div>
      ) : null}

      <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="max-w-prose">
          <CategoryForm
            categoryId={category.id}
            initial={{ title: category.title, slug: category.slug, sortOrder: String(category.sortOrder) }}
            slugLocked={category.status !== "draft"}
          />
        </div>
        <aside aria-labelledby="visibility-heading">
          <h2 id="visibility-heading" className="eyebrow mb-4 text-muted">
            Visibility
          </h2>
          <StatusControls
            id={category.id}
            status={category.status}
            action={setCategoryStatus}
            confirmArchive={`Archive ${category.title}? It and every product in it will disappear from the storefront.`}
          />
          <p className="mt-4 text-caption text-muted">
            Hiding a category also hides all of its products from the storefront.
            {inNav
              ? " It is linked from the site's main navigation, which would then lead to a missing page until the link is removed in code."
              : null}
          </p>
        </aside>
      </div>
    </>
  );
}
