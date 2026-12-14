import type { Metadata } from "next";
import Link from "next/link";
import { ProductListing } from "@/components/product-listing";
import { getNewArrivals } from "@/db/queries/catalog";

/** Upper bound for the page until the catalog is large enough to need pagination. */
const NEW_IN_LIMIT = 48;

export const metadata: Metadata = {
  title: "New In",
  description: "The latest arrivals from Atelier: ready-to-wear, handbags, shoes and jewelry.",
};

export default async function NewInPage() {
  const products = await getNewArrivals(NEW_IN_LIMIT);

  return (
    <ProductListing
      title="New In"
      eyebrow="Just arrived"
      products={products}
      empty={
        <>
          <p className="text-body text-muted">New pieces are on their way. Check back soon.</p>
          <Link href="/" className="btn btn-secondary mt-8">
            Return home
          </Link>
        </>
      }
    />
  );
}
