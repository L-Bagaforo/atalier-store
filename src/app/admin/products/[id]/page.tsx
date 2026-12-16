import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { setProductStatus } from "@/app/admin/products/actions";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import { FormNotice } from "@/components/admin/form-parts";
import { ProductForm } from "@/components/admin/product-form";
import { StatusBadge } from "@/components/admin/status-badge";
import { StatusControls } from "@/components/admin/status-controls";
import { StockPanel } from "@/components/admin/stock-panel";
import {
  type AdminProduct,
  getAdminProduct,
  getCategoryOptions,
  getHeldStock,
  getStockHistory,
} from "@/db/queries/admin-catalog";
import { requireAdmin } from "@/lib/admin";
import { describeImageSrc, REASON_LABELS } from "@/lib/admin-catalog";

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <EditProduct params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const timeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

async function EditProduct({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const { id: idParam } = await params;
  const id = Number(idParam);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const [product, categories, history, held, query] = await Promise.all([
    getAdminProduct(id),
    getCategoryOptions(),
    getStockHistory(id),
    getHeldStock(id),
    searchParams,
  ]);
  if (!product) notFound();

  const live = product.status === "active" && product.category.status === "active";

  return (
    <>
      <AdminPageHeader
        eyebrow={`Product · ${product.sku}`}
        title={product.name}
        back={{ href: "/admin/products", label: "Products" }}
        actions={
          live ? (
            <Link href={`/products/${product.slug}`} className="btn btn-ghost btn-sm" target="_blank">
              View on storefront
            </Link>
          ) : null
        }
      >
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
          <StatusBadge status={product.status} />
          {product.status === "active" && product.category.status !== "active" ? (
            <p className="text-caption text-muted">
              Hidden: its category, {product.category.title}, is {product.category.status}.
            </p>
          ) : null}
        </div>
      </AdminPageHeader>

      {query.created ? (
        <div className="mt-6">
          <FormNotice tone="success">Draft created. Add stock, then publish when it&rsquo;s ready.</FormNotice>
        </div>
      ) : null}

      <div className="mt-8 grid gap-12 xl:grid-cols-[minmax(0,1fr)_36rem]">
        <div className="max-w-[content]">
          <ProductForm
            productId={product.id}
            initial={formValues(product)}
            images={product.images.map((image) => ({ ...describeImageSrc(image.src), alt: image.alt }))}
            categories={categories}
            slugLocked={product.status !== "draft"}
          />
        </div>

        <aside className="flex flex-col gap-12 xl:mr-26">
          <section aria-labelledby="status-heading">
            <h2 id="status-heading" className="eyebrow mb-4 text-muted">
              Visibility
            </h2>
            <StatusControls
              id={product.id}
              status={product.status}
              action={setProductStatus}
              confirmArchive={`Archive ${product.name}? It will disappear from the storefront.`}
            />
          </section>

          <section aria-labelledby="stock-heading">
            <h2 id="stock-heading" className="eyebrow mb-4 text-muted">
              Stock
            </h2>
            <StockPanel
              productId={product.id}
              sizes={product.stock.map((row) => ({
                id: row.id,
                size: row.size,
                quantity: row.quantity,
                held: held.get(row.size) ?? 0,
              }))}
            />
          </section>

          <section aria-labelledby="history-heading">
            <h2 id="history-heading" className="eyebrow mb-4 text-muted">
              Stock history
            </h2>
            {history.length === 0 ? (
              <p className="text-caption text-muted">No changes recorded yet.</p>
            ) : (
              <ol className="border-t">
                {history.map((entry) => (
                  <li key={entry.id} className="grid grid-cols-[1fr_auto] gap-x-4 border-b py-3 text-caption">
                    <p>
                      <span className="tabular-nums">{entry.delta > 0 ? `+${entry.delta}` : entry.delta}</span>{" "}
                      {entry.size} · {REASON_LABELS[entry.reason]}
                    </p>
                    <p className="text-right tabular-nums text-muted">{entry.quantityAfter} after</p>
                    <p className="text-muted">
                      {timeFormat.format(entry.createdAt)}
                      {entry.actor ? ` · ${entry.actor}` : null}
                    </p>
                    {entry.note ? <p className="col-span-2 text-muted">&ldquo;{entry.note}&rdquo;</p> : null}
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}

function formValues(product: AdminProduct) {
  return {
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    categoryId: String(product.categoryId),
    price: String(product.priceCents / 100),
    color: product.color,
    badge: product.badge ?? "",
    description: product.description,
    details: product.details.join("\n"),
    composition: product.composition,
    care: product.care,
    madeIn: product.madeIn,
    sizes: "",
  };
}
