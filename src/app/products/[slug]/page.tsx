import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProductCard } from "@/components/product-card";
import { AccordionItem } from "@/components/product/product-accordion";
import { ProductGallery } from "@/components/product/product-gallery";
import { PurchasePanel } from "@/components/product/purchase-panel";
import { SectionHeading } from "@/components/section-heading";
import { getProductBySlug, getProductSlugs, getRelatedProducts } from "@/db/queries/catalog";
import { formatPrice, type Product, stockStatus, totalStock } from "@/lib/products";

type Params = PageProps<"/products/[slug]">["params"];

/**
 * Every product in the database at build time is prerendered; other slugs
 * render on demand and 404 if missing. Cache Components requires at least one
 * param, so the build needs a seeded database.
 */
export async function generateStaticParams() {
  const slugs = await getProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found" };

  const [image] = product.images;
  return {
    title: product.name,
    description: product.description,
    openGraph: {
      title: product.name,
      description: product.description,
      images: [{ url: image.src, alt: image.alt }],
    },
  };
}

export default function ProductPage({ params }: PageProps<"/products/[slug]">) {
  // Params are read inside the boundary so the page shell can prerender for any URL.
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductDetail params={params} />
    </Suspense>
  );
}

async function ProductDetail({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const { category } = product;
  const related = await getRelatedProducts(product.slug, category.slug);

  return (
    <>
      <ProductJsonLd product={product} />

      <article className="lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <ProductGallery images={product.images} productName={product.name} />

        <div className="px-gutter pt-8 pb-section-sm lg:px-[calc(var(--spacing-gutter)*1.5)] lg:pt-12">
          <div className="mx-auto max-w-md lg:sticky lg:top-[calc(var(--header-h)+3rem)] lg:mx-0">
            <nav aria-label="Breadcrumb" className="text-micro uppercase text-muted">
              <ol className="flex flex-wrap items-center gap-2">
                <li>
                  <Link href="/" className="link-muted">
                    Home
                  </Link>
                </li>
                <li aria-hidden="true">/</li>
                <li>
                  <Link href={category.href} className="link-muted">
                    {category.title}
                  </Link>
                </li>
              </ol>
            </nav>

            <header className="mt-6 border-b pb-6">
              {product.badge ? <p className="eyebrow mb-3 text-muted">{product.badge}</p> : null}
              <h1 className="text-title">{product.name}</h1>
              <p className="price mt-3 text-lead">{formatPrice(product.price)}</p>
            </header>

            <div className="mt-6">
              <PurchasePanel
                productSlug={product.slug}
                productName={product.name}
                color={product.color}
                stock={product.stock}
              />
            </div>

            <ul className="mt-8 flex flex-col gap-2 border-y py-5 text-caption text-muted">
              <li>Complimentary express shipping and returns</li>
              <li>Signature gift wrapping on every order</li>
            </ul>

            <div>
              <AccordionItem title="Description" defaultOpen>
                <p className="text-body">{product.description}</p>
                <ul className="mt-4 flex list-disc flex-col gap-1.5 pl-4">
                  {product.details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              </AccordionItem>
              <AccordionItem title="Materials & care">
                <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                  <dt className="text-ink">Composition</dt>
                  <dd>{product.composition}</dd>
                  <dt className="text-ink">Care</dt>
                  <dd>{product.care}</dd>
                  <dt className="text-ink">Made in</dt>
                  <dd>{product.madeIn}</dd>
                </dl>
              </AccordionItem>
              <AccordionItem title="Shipping & returns">
                <p>
                  Complimentary express delivery in 2–4 business days. Returns are free within 30
                  days of delivery, in original condition with all tags attached.
                </p>
              </AccordionItem>
            </div>

            <p className="mt-6 text-micro uppercase text-muted">Style {product.sku}</p>
          </div>
        </div>
      </article>

      {related.length > 0 ? (
        <section aria-labelledby="related-title" className="layout-page border-t py-section">
          <SectionHeading
            id="related-title"
            eyebrow="Complete the look"
            title="You may also like"
            link={{ label: `View ${category.title}`, href: category.href }}
          />
          <ul className="scroller-x">
            {related.map((item) => (
              <li key={item.slug}>
                <ProductCard
                  product={item}
                  sizes="(min-width: 1024px) 24vw, (min-width: 768px) 38vw, 72vw"
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

/** Same grid as the loaded page so nothing shifts when it streams in. */
function ProductSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading product"
      className="lg:grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
    >
      <div className="aspect-product animate-pulse bg-surface" />
      <div className="px-gutter pt-8 lg:px-[calc(var(--spacing-gutter)*1.5)] lg:pt-12">
        <div className="mx-auto flex max-w-md flex-col gap-4 lg:mx-0">
          <div className="h-3 w-32 animate-pulse bg-surface" />
          <div className="mt-4 h-7 w-3/4 animate-pulse bg-surface" />
          <div className="h-5 w-24 animate-pulse bg-surface" />
          <div className="mt-6 h-12 w-full animate-pulse bg-surface" />
        </div>
      </div>
    </div>
  );
}

const availability = {
  in_stock: "https://schema.org/InStock",
  low_stock: "https://schema.org/LimitedAvailability",
  out_of_stock: "https://schema.org/OutOfStock",
} as const;

/** Product structured data for search results. */
function ProductJsonLd({ product }: { product: Product }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    description: product.description,
    color: product.color,
    category: product.category.title,
    brand: { "@type": "Brand", name: "Atelier" },
    image: product.images.map((image) => image.src),
    offers: {
      "@type": "Offer",
      price: product.price,
      priceCurrency: "USD",
      availability: availability[stockStatus(totalStock(product))],
    },
  };

  return (
    <script
      type="application/ld+json"
      // Escape "<" so product text can never close the script tag.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
