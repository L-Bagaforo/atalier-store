import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { SearchIcon } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import { ProductListingSkeleton } from "@/components/product-listing";
import { RecordSearch } from "@/components/search/record-search";
import { getCategories, searchCategories, searchProducts } from "@/db/queries/catalog";
import { popularSearches } from "@/lib/catalog";
import { isSearchable, type ParsedQuery, parseSearchQuery, SEARCH_MAX_LENGTH, searchHref } from "@/lib/search";

/** Upper bound until the catalog is large enough to need pagination. */
const RESULT_LIMIT = 48;
const CATEGORY_LIMIT = 6;

export const metadata: Metadata = {
  title: "Search",
  description: "Search Atelier for ready-to-wear, handbags, shoes and jewelry.",
  // Result pages are endless variations of the catalog: keep them out of search engines.
  robots: { index: false, follow: true },
};

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  // The query is read inside the boundary so the page shell can prerender.
  return (
    <Suspense fallback={<ProductListingSkeleton />}>
      <SearchResults searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchResults({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const { q } = await searchParams;
  // Untrusted: ?q= can be missing, repeated, very long or full of symbols.
  const query = parseSearchQuery(Array.isArray(q) ? q[0] : q);

  if (!isSearchable(query)) return <EmptySearch query={query} />;

  const [products, categories] = await Promise.all([
    searchProducts(query.terms, RESULT_LIMIT),
    searchCategories(query.terms, CATEGORY_LIMIT),
  ]);

  return (
    <Shell query={query}>
      <RecordSearch text={query.text} />

      <header className="mt-10 mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b pb-6 lg:mb-12">
        <div>
          <p className="eyebrow mb-3 text-muted">Search results</p>
          <h1 className="text-heading">&ldquo;{query.text}&rdquo;</h1>
        </div>
        {products.length > 0 ? (
          <p className="text-caption text-muted" role="status">
            {products.length} {products.length === 1 ? "piece" : "pieces"}
          </p>
        ) : null}
      </header>

      {categories.length > 0 ? (
        <nav aria-label="Matching categories" className="mb-10 flex flex-wrap items-center gap-2">
          <span className="eyebrow mr-2 text-muted">Categories</span>
          {categories.map((category) => (
            <Link key={category.href} href={category.href} className="btn btn-secondary btn-sm">
              {category.title}
            </Link>
          ))}
        </nav>
      ) : null}

      {products.length > 0 ? (
        <ul className="grid-products">
          {products.map((product, index) => (
            <li key={product.slug}>
              <ProductCard
                product={product}
                sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 50vw"
                preload={index < 2}
                showStock
              />
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center py-section-sm text-center">
          <p className="text-body" role="status">
            {categories.length > 0
              ? "No pieces match, but the categories above might."
              : `No results for “${query.text}”.`}
          </p>
          <p className="mt-2 text-caption text-muted">
            Check the spelling, or try a broader word such as a material, color or category.
          </p>
          <PopularSearches className="mt-8 justify-center" />
          <Link href="/new-in" className="btn mt-10">
            Shop New In
          </Link>
        </div>
      )}
    </Shell>
  );
}

/** No query yet (or nothing searchable in it): the form, suggestions and categories. */
async function EmptySearch({ query }: { query: ParsedQuery }) {
  const categories = await getCategories();

  return (
    <Shell query={query}>
      <h1 className="mt-10 text-heading">Search</h1>
      <p className="mt-3 text-body text-muted">
        Search by piece, material, color or style number.
      </p>

      <div className="mt-12 grid gap-10 border-t pt-10 sm:grid-cols-2">
        <section aria-labelledby="popular-heading">
          <h2 id="popular-heading" className="eyebrow mb-4 text-muted">
            Popular searches
          </h2>
          <PopularSearches />
        </section>

        {categories.length > 0 ? (
          <nav aria-labelledby="categories-heading">
            <h2 id="categories-heading" className="eyebrow mb-4 text-muted">
              Shop by category
            </h2>
            <ul className="flex flex-col gap-3">
              <li>
                <Link href="/new-in" className="link-reveal text-body">
                  New In
                </Link>
              </li>
              {categories.map((category) => (
                <li key={category.href}>
                  <Link href={category.href} className="link-reveal text-body">
                    {category.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
    </Shell>
  );
}

/** Breadcrumb and search form shared by every state of the page. */
function Shell({ query, children }: { query: ParsedQuery; children: ReactNode }) {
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
            Search
          </li>
        </ol>
      </nav>

      <Form action="/search" role="search" className="mt-6 flex max-w-2xl gap-2">
        <label htmlFor="search-page-input" className="sr-only">
          Search products
        </label>
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
          <input
            // Remount on a new query so the field shows it.
            key={query.text}
            id="search-page-input"
            type="search"
            name="q"
            defaultValue={query.text}
            maxLength={SEARCH_MAX_LENGTH}
            placeholder="Search for pieces, materials, colors"
            autoComplete="off"
            enterKeyHint="search"
            className="field pl-12"
          />
        </div>
        <button type="submit" className="btn">
          Search
        </button>
      </Form>

      {children}
    </div>
  );
}

function PopularSearches({ className = "" }: { className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-2 ${className}`}>
      {popularSearches.map((text) => (
        <li key={text}>
          <Link href={searchHref(text)} className="btn btn-secondary btn-sm">
            {text}
          </Link>
        </li>
      ))}
    </ul>
  );
}
