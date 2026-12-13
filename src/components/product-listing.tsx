import Link from "next/link";
import type { ReactNode } from "react";
import type { Product } from "@/lib/products";
import { ProductCard } from "./product-card";

/**
 * Full-page product listing: breadcrumb, page heading with a piece count, and
 * the catalog grid (2 / 3 / 4 columns). Shows `empty` when there are no products.
 */
export function ProductListing({
  title,
  eyebrow,
  products,
  empty,
}: {
  title: string;
  eyebrow?: string;
  products: Product[];
  empty: ReactNode;
}) {
  return (
    <div className="layout-page pt-8 pb-section lg:pt-12">
      <nav aria-label="Breadcrumb" className="text-micro uppercase text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="link-muted">
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink">
            {title}
          </li>
        </ol>
      </nav>

      <header className="mt-6 mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b pb-6 lg:mb-12">
        <div>
          {eyebrow ? <p className="eyebrow mb-3 text-muted">{eyebrow}</p> : null}
          <h1 className="text-heading">{title}</h1>
        </div>
        {products.length > 0 ? (
          <p className="text-caption text-muted">
            {products.length} {products.length === 1 ? "piece" : "pieces"}
          </p>
        ) : null}
      </header>

      {products.length > 0 ? (
        <ul className="grid-products">
          {products.map((product, index) => (
            <li key={product.slug}>
              <ProductCard
                product={product}
                sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
                preload={index < 2}
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center py-section-sm text-center">{empty}</div>
      )}
    </div>
  );
}

/** Skeleton matching ProductListing's layout, for Suspense fallbacks. */
export function ProductListingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading products" className="layout-page pt-8 pb-section lg:pt-12">
      <div className="h-3 w-32 animate-pulse bg-surface" />
      <div className="mt-6 mb-8 border-b pb-6 lg:mb-12">
        <div className="h-3 w-24 animate-pulse bg-surface" />
        <div className="mt-3 h-10 w-56 animate-pulse bg-surface" />
      </div>
      <div className="grid-products">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="aspect-product animate-pulse bg-surface" />
        ))}
      </div>
    </div>
  );
}
