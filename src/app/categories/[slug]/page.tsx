import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductListing, ProductListingSkeleton } from "@/components/product-listing";
import { getCategorySlugs, getCategoryWithProducts } from "@/db/queries/catalog";

type Params = PageProps<"/categories/[slug]">["params"];

/**
 * Every category in the database at build time is prerendered; other slugs
 * render on demand and 404 if missing. Cache Components requires at least one
 * param, so the build needs a seeded database.
 */
export async function generateStaticParams() {
  const slugs = await getCategorySlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const result = await getCategoryWithProducts(slug);
  if (!result) return { title: "Category not found" };

  const { title } = result.category;
  return {
    title,
    description: `Shop ${title} at Atelier. Complimentary express shipping and returns.`,
  };
}

export default function CategoryPage({ params }: PageProps<"/categories/[slug]">) {
  // Params are read inside the boundary so the page shell can prerender for any URL.
  return (
    <Suspense fallback={<ProductListingSkeleton />}>
      <CategoryListing params={params} />
    </Suspense>
  );
}

async function CategoryListing({ params }: { params: Params }) {
  const { slug } = await params;
  const result = await getCategoryWithProducts(slug);
  if (!result) notFound();

  const { category, products } = result;
  return (
    <ProductListing
      title={category.title}
      eyebrow="Collection"
      products={products}
      empty={
        <>
          <p className="text-body text-muted">
            Nothing in {category.title} just yet. New pieces are on their way.
          </p>
          <Link href="/new-in" className="btn btn-secondary mt-8">
            Shop New In
          </Link>
        </>
      }
    />
  );
}
