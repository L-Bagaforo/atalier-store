import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import type { CheckoutNotice } from "@/app/(store)/checkout/actions";
import { BagView } from "@/components/bag/bag-view";
import { getProductsBySlugs } from "@/db/queries/catalog";
import { auth } from "@/lib/auth";
import { BAG_COOKIE, parseBag } from "@/lib/bag";

export const metadata: Metadata = {
  title: "Shopping bag",
  description: "Review the pieces in your Atelier shopping bag.",
  robots: { index: false },
};

const NOTICES = ["cancelled", "unavailable", "busy", "error"] as const satisfies readonly CheckoutNotice[];

export default function BagPage({ searchParams }: PageProps<"/bag">) {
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
              Shopping bag
            </li>
          </ol>
        </nav>
      </div>

      {/* The bag lives in a cookie, so everything below renders per request. */}
      <Suspense fallback={<BagSkeleton />}>
        <Bag searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Bag({ searchParams }: Pick<PageProps<"/bag">, "searchParams">) {
  const lines = parseBag((await cookies()).get(BAG_COOKIE)?.value);
  const [products, session, query] = await Promise.all([
    getProductsBySlugs([...new Set(lines.map((line) => line.slug))]),
    auth.api.getSession({ headers: await headers() }),
    searchParams,
  ]);
  const checkoutNotice = NOTICES.find((notice) => notice === query.checkout);

  return (
    <div className="layout-content pb-section">
      <BagView
        products={products}
        initialLines={lines}
        signedIn={session !== null}
        checkoutNotice={checkoutNotice}
      />
    </div>
  );
}

function BagSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading bag" className="layout-content pb-section">
      <div className="mt-6 mb-8 border-b pb-6 lg:mb-12">
        <div className="h-3 w-24 animate-pulse bg-surface" />
        <div className="mt-3 h-10 w-56 animate-pulse bg-surface" />
      </div>
      <div className="flex flex-col gap-6">
        {Array.from({ length: 2 }, (_, i) => (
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
