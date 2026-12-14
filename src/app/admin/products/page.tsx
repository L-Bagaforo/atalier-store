import type { Metadata } from "next";
import Form from "next/form";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageHeader } from "@/components/admin/page-header";
import { AdminSkeleton } from "@/components/admin/admin-skeleton";
import { StatusBadge, StockCount } from "@/components/admin/status-badge";
import {
  ADMIN_PAGE_SIZE,
  type AdminProductRow,
  countProductsByStatus,
  getCategoryOptions,
  listAdminProducts,
} from "@/db/queries/admin-catalog";
import { requireAdmin } from "@/lib/admin";
import {
  adminHref,
  CATALOG_STATUSES,
  type CatalogStatus,
  isCatalogStatus,
  STATUS_LABELS,
  STOCK_FILTER_LABELS,
  STOCK_FILTERS,
  type StockFilter,
} from "@/lib/admin-catalog";
import { formatPrice, LOW_STOCK_THRESHOLD, stockStatus } from "@/lib/products";

export const metadata: Metadata = { title: "Products" };

export default function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Products searchParams={searchParams} />
    </Suspense>
  );
}

function one(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
}

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

async function Products({ searchParams }: Pick<PageProps<"/admin/products">, "searchParams">) {
  await requireAdmin();
  const params = await searchParams;

  const q = one(params.q)?.slice(0, 100);
  const statusParam = one(params.status);
  const status: CatalogStatus | undefined = isCatalogStatus(statusParam) ? statusParam : undefined;
  const stockParam = one(params.stock);
  const stock = (STOCK_FILTERS as readonly string[]).includes(stockParam ?? "")
    ? (stockParam as StockFilter)
    : undefined;
  const category = one(params.category);
  const page = Math.max(1, Math.floor(Number(one(params.page)) || 1));

  const [list, counts, categoryOptions] = await Promise.all([
    listAdminProducts({ q, status, category, stock, page }),
    countProductsByStatus(),
    getCategoryOptions(),
  ]);

  const filters = { q, status, category, stock };
  const filtered = Boolean(q || category || stock);
  const allCount = counts.active + counts.draft + counts.archived;
  const first = list.total === 0 ? 0 : (list.page - 1) * ADMIN_PAGE_SIZE + 1;
  const last = Math.min(list.page * ADMIN_PAGE_SIZE, list.total);

  return (
    <>
      <AdminPageHeader
        eyebrow="Catalog"
        title="Products"
        actions={
          <Link href="/admin/products/new" className="btn btn-sm">
            New product
          </Link>
        }
      />

      {/* Status tabs keep the other filters. */}
      <nav aria-label="Product status" className="mt-6 border-b">
        <ul className="scroller-x flex gap-6">
          {[undefined, ...CATALOG_STATUSES].map((value) => (
            <li key={value ?? "all"} className="shrink-0">
              <Link
                href={adminHref("/admin/products", { ...filters, status: value })}
                aria-current={status === value ? "page" : undefined}
                className={`eyebrow -mb-px inline-block border-b py-3 ${
                  status === value ? "border-ink" : "border-transparent text-muted hover:text-ink"
                }`}
              >
                {value ? STATUS_LABELS[value] : "All"}{" "}
                <span className="tabular-nums text-muted">{value ? counts[value] : allCount}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <Form action="/admin/products" className="mt-6 grid gap-3 md:grid-cols-[1fr_12rem_12rem_auto]">
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <label className="sr-only" htmlFor="product-search">
          Search products
        </label>
        <input
          id="product-search"
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Search name, style number or slug"
          className="field"
        />
        <label className="sr-only" htmlFor="product-category">
          Category
        </label>
        <select id="product-category" name="category" defaultValue={category ?? ""} className="field field-select">
          <option value="">All categories</option>
          {categoryOptions.map((option) => (
            <option key={option.id} value={option.slug}>
              {option.title}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="product-stock">
          Stock
        </label>
        <select id="product-stock" name="stock" defaultValue={stock ?? ""} className="field field-select">
          <option value="">Any stock</option>
          {STOCK_FILTERS.map((value) => (
            <option key={value} value={value}>
              {STOCK_FILTER_LABELS[value]}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button type="submit" className="btn btn-secondary flex-1 md:flex-none">
            Filter
          </button>
          {filtered ? (
            <Link href={adminHref("/admin/products", { status })} className="btn btn-ghost">
              Clear
            </Link>
          ) : null}
        </div>
      </Form>

      <p role="status" className="mt-6 text-caption text-muted">
        {list.total === 0
          ? "No products match."
          : list.rows.length === 0
            ? `This page is past the end of ${list.total} ${list.total === 1 ? "product" : "products"}.`
            : `Showing ${first}–${last} of ${list.total} ${list.total === 1 ? "product" : "products"}`}
        {stock === "low" ? ` · low stock means a size at ${LOW_STOCK_THRESHOLD} or fewer` : null}
      </p>

      {list.rows.length === 0 && list.total > 0 ? (
        <div className="py-section-sm text-center">
          <Link href={adminHref("/admin/products", filters)} className="btn btn-secondary">
            Back to the first page
          </Link>
        </div>
      ) : list.rows.length === 0 ? (
        <div className="flex flex-col items-center py-section-sm text-center">
          <p className="text-body text-muted">
            {filtered || status ? "Try another search or clear the filters." : "No products yet."}
          </p>
          <div className="mt-6 flex gap-3">
            {filtered || status ? (
              <Link href="/admin/products" className="btn btn-secondary">
                Show all products
              </Link>
            ) : null}
            <Link href="/admin/products/new" className="btn">
              New product
            </Link>
          </div>
        </div>
      ) : (
        <ProductTable rows={list.rows} />
      )}

      {list.pageCount > 1 ? (
        <nav aria-label="Pages" className="mt-8 flex items-center justify-between gap-4">
          {list.page > 1 ? (
            <Link href={adminHref("/admin/products", { ...filters, page: list.page - 1 })} className="btn btn-secondary btn-sm">
              Previous
            </Link>
          ) : (
            <span />
          )}
          <p className="text-caption text-muted tabular-nums">
            Page {list.page} of {list.pageCount}
          </p>
          {list.page < list.pageCount ? (
            <Link href={adminHref("/admin/products", { ...filters, page: list.page + 1 })} className="btn btn-secondary btn-sm">
              Next
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </>
  );
}

function ProductTable({ rows }: { rows: AdminProductRow[] }) {
  return (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[48rem] text-left">
        <thead>
          <tr className="border-b">
            <th scope="col" className="eyebrow py-3 pr-4 font-medium text-muted">
              Product
            </th>
            <th scope="col" className="eyebrow py-3 pr-4 font-medium text-muted">
              Category
            </th>
            <th scope="col" className="eyebrow py-3 pr-4 text-right font-medium text-muted">
              Price
            </th>
            <th scope="col" className="eyebrow py-3 pr-4 font-medium text-muted">
              Stock
            </th>
            <th scope="col" className="eyebrow py-3 pr-4 font-medium text-muted">
              Status
            </th>
            <th scope="col" className="eyebrow py-3 font-medium text-muted">
              Updated
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b">
              <td className="py-3 pr-4">
                <div className="flex items-center gap-4">
                  <div className="media-well aspect-product w-10 shrink-0">
                    {row.image ? (
                      <Image src={row.image.src} alt="" fill sizes="40px" className="object-cover" />
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <Link href={`/admin/products/${row.id}`} className="link-reveal text-caption">
                      {row.name}
                    </Link>
                    <p className="text-micro text-muted">{row.sku}</p>
                  </div>
                </div>
              </td>
              <td className="py-3 pr-4 text-caption">
                {row.categoryTitle}
                {row.categoryStatus === "active" ? null : (
                  <span className="text-muted"> ({STATUS_LABELS[row.categoryStatus].toLowerCase()})</span>
                )}
              </td>
              <td className="price py-3 pr-4 text-right">{formatPrice(row.priceCents / 100)}</td>
              <td className="py-3 pr-4">
                <StockCount
                  count={row.totalStock}
                  status={stockStatus(row.totalStock)}
                  label={
                    row.sizeCount === 0
                      ? "No sizes"
                      : `${row.totalStock} · ${row.sizeCount} ${row.sizeCount === 1 ? "size" : "sizes"}`
                  }
                />
              </td>
              <td className="py-3 pr-4">
                <StatusBadge status={row.status} />
              </td>
              <td className="py-3 text-caption text-muted tabular-nums">{dateFormat.format(row.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
