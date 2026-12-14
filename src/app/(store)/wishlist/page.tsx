import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import { ProductCard } from "@/components/product-card";
import { SectionHeading } from "@/components/section-heading";
import { WishlistView } from "@/components/wishlist/wishlist-view";
import { getProductsBySlugs, getWishlistSuggestions } from "@/db/queries/catalog";
import { parseWishlist, WISHLIST_COOKIE } from "@/lib/wishlist";

export const metadata: Metadata = {
  title: "Wishlist",
  description: "Pieces you have saved at Atelier.",
  robots: { index: false },
};

export default function WishlistPage() {
  return (
    <>
      <div className="layout-content pt-8 lg:pt-12">
        <nav aria-label="Breadcrumb" className="text-micro uppercase text-muted">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link href="/" className="link-muted">
                Home
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink">
              Wishlist
            </li>
          </ol>
        </nav>
      </div>

      {/* The wishlist lives in a cookie, so everything below renders per request. */}
      <Suspense fallback={<WishlistSkeleton />}>
        <Wishlist />
      </Suspense>
    </>
  );
}

async function Wishlist() {
  const slugs = parseWishlist((await cookies()).get(WISHLIST_COOKIE)?.value);
  const products = await getProductsBySlugs(slugs);
  const categorySlugs = [...new Set(products.map((p) => p.category.slug))];
  const suggestions = await getWishlistSuggestions(slugs, categorySlugs);

  return (
    <>
      <div className="layout-content pb-section-sm">
        <WishlistView products={products} />
      </div>

      {suggestions.length > 0 ? (
        <section aria-labelledby="suggestions-title" className="layout-content">
          <div className="border-t py-section">
            <SectionHeading
              id="suggestions-title"
              eyebrow="Picked for you"
              title="You may also like"
              link={{ label: "Shop new in", href: "/new-in" }}
            />
            <ul className="scroller-x">
              {suggestions.map((item) => (
                <li key={item.slug}>
                  <ProductCard
                    product={item}
                    sizes="(min-width: 1280px) 19rem, (min-width: 1024px) 24vw, (min-width: 768px) 38vw, 72vw"
                  />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </>
  );
}

function WishlistSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading wishlist" className="layout-content pb-section-sm">
      <div className="mt-6 mb-8 border-b pb-6 lg:mb-12">
        <div className="h-3 w-24 animate-pulse bg-surface" />
        <div className="mt-3 h-10 w-48 animate-pulse bg-surface" />
      </div>
      <div className="flex flex-col gap-6">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="flex gap-6 border-b pb-6">
            <div className="aspect-product w-26 animate-pulse bg-surface sm:w-36" />
            <div className="flex flex-1 flex-col gap-3">
              <div className="h-4 w-1/2 animate-pulse bg-surface" />
              <div className="h-4 w-1/4 animate-pulse bg-surface" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
