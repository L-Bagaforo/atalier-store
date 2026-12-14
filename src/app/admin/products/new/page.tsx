import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import { ProductForm } from "@/components/admin/product-form";
import { getCategoryOptions } from "@/db/queries/admin-catalog";
import { requireAdmin } from "@/lib/admin";

export const metadata: Metadata = { title: "New product" };

export default function NewProductPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <NewProduct />
    </Suspense>
  );
}

async function NewProduct() {
  await requireAdmin();
  const categories = await getCategoryOptions();

  return (
    <>
      <AdminPageHeader eyebrow="Catalog" title="New product" back={{ href: "/admin/products", label: "Products" }}>
        <p className="mt-4 max-w-prose text-body text-muted">
          New products start as drafts, hidden from the storefront. Set stock and publish from the product page.
        </p>
      </AdminPageHeader>
      <div className="mt-8 max-w-content">
        <ProductForm
          initial={{
            name: "",
            slug: "",
            sku: "",
            categoryId: "",
            price: "",
            color: "",
            badge: "",
            description: "",
            details: "",
            composition: "",
            care: "",
            madeIn: "",
            sizes: "",
          }}
          images={[]}
          categories={categories}
          slugLocked={false}
        />
      </div>
    </>
  );
}
