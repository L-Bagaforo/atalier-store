import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import { SectionHeading } from "@/components/section-heading";
import { getCategories, getNewArrivals } from "@/db/queries/catalog";
import {
  campaign,
  categoryImages,
  featuredCollections,
  hero,
  services,
  story,
} from "@/lib/catalog";

/** Vertical gradient that keeps white text legible over photography. */
const imageScrim = "absolute inset-0 bg-linear-to-t from-black/60 via-black/15 to-transparent";

export default function Home() {
  return (
    <>
      <Hero />
      <FeaturedCollections />
      <NewArrivals />
      <Campaign />
      <ShopByCategory />
      <Story />
      <Services />
    </>
  );
}

function Hero() {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative h-[calc(100svh-var(--header-h))] max-h-[62rem] min-h-[34rem] overflow-hidden bg-ink text-paper"
    >
      <Image
        src={hero.image.src}
        alt={hero.image.alt}
        fill
        preload
        fetchPriority="high"
        sizes="100vw"
        className="object-cover object-[50%_22%]"
      />
      <div className={imageScrim} />

      <div className="layout-page relative flex h-full flex-col justify-end pb-section-sm">
        <p className="eyebrow">{hero.eyebrow}</p>
        <h1 id="hero-title" className="mt-4 max-w-[12ch] font-display text-display">
          {hero.title}
        </h1>
        <p className="mt-5 max-w-md text-lead text-paper/85">{hero.body}</p>
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-5">
          <Link href={hero.primary.href} className="btn btn-inverse">
            {hero.primary.label}
          </Link>
          <Link href={hero.secondary.href} className="link-reveal eyebrow">
            {hero.secondary.label}
          </Link>
        </div>
      </div>
    </section>
  );
}

function FeaturedCollections() {
  return (
    <section aria-label="Featured collections" className="grid-split pt-grid-x">
      {featuredCollections.map((collection) => (
        <Link
          key={collection.slug}
          href={collection.href}
          className="group relative block aspect-portrait overflow-hidden bg-surface text-paper md:aspect-auto md:h-[min(88svh,56rem)]"
        >
          <Image
            src={collection.image.src}
            alt={collection.image.alt}
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover object-[50%_30%] transition-transform duration-(--duration-slow) ease-luxe group-hover:scale-[1.02]"
          />
          <div className={imageScrim} />
          <div className="absolute inset-x-0 bottom-0 p-gutter">
            <p className="eyebrow">{collection.eyebrow}</p>
            <h2 className="mt-2 text-heading">{collection.title}</h2>
            <span className="link-reveal eyebrow mt-5 inline-block">Shop now</span>
          </div>
        </Link>
      ))}
    </section>
  );
}

async function NewArrivals() {
  const newArrivals = await getNewArrivals();
  if (newArrivals.length === 0) return null;

  return (
    <section aria-labelledby="new-in-title" className="layout-page py-section">
      <SectionHeading
        id="new-in-title"
        eyebrow="Just arrived"
        title="New In"
        link={{ label: "View all", href: "/new-in" }}
      />
      <ul className="scroller-x">
        {newArrivals.map((product) => (
          <li key={product.slug}>
            <ProductCard
              product={product}
              sizes="(min-width: 1024px) 24vw, (min-width: 768px) 38vw, 72vw"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Campaign() {
  return (
    <section
      aria-labelledby="campaign-title"
      className="relative h-[85svh] max-h-[56rem] min-h-[30rem] overflow-hidden bg-ink text-paper"
    >
      <Image
        src={campaign.image.src}
        alt={campaign.image.alt}
        fill
        sizes="100vw"
        className="object-cover object-[50%_30%]"
      />
      <div className={imageScrim} />

      <div className="layout-content relative flex h-full flex-col items-center justify-end pb-section-sm text-center">
        <p className="eyebrow">{campaign.eyebrow}</p>
        <h2 id="campaign-title" className="mt-4 font-display text-display">
          {campaign.title}
        </h2>
        <Link href={campaign.cta.href} className="btn btn-inverse mt-8">
          {campaign.cta.label}
        </Link>
      </div>
    </section>
  );
}

async function ShopByCategory() {
  const featuredCategories = (await getCategories()).flatMap((category) => {
    const image = categoryImages[category.slug];
    return image ? [{ ...category, image }] : [];
  });
  if (featuredCategories.length === 0) return null;

  return (
    <section aria-labelledby="categories-title" className="layout-page py-section">
      <SectionHeading id="categories-title" eyebrow="Explore" title="Shop by category" />
      <ul className="grid grid-cols-2 gap-x-grid-x gap-y-8 lg:grid-cols-4">
        {featuredCategories.map((category) => (
          <li key={category.slug}>
            <Link href={category.href} className="group block">
              <div className="media-well aspect-portrait">
                <Image
                  src={category.image.src}
                  alt={category.image.alt}
                  fill
                  sizes="(min-width: 1024px) 25vw, 50vw"
                  className="transition-transform duration-(--duration-slow) ease-luxe group-hover:scale-[1.03]"
                />
              </div>
              <div className="mt-4 flex items-center gap-2">
                <h3 className="eyebrow">{category.title}</h3>
                <ArrowRightIcon className="size-4 transition-transform duration-(--duration-base) ease-luxe group-hover:translate-x-1" />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Story() {
  return (
    <section aria-labelledby="story-title" className="grid bg-surface md:grid-cols-2">
      <div className="relative aspect-portrait md:aspect-auto md:min-h-[44rem]">
        <Image
          src={story.image.src}
          alt={story.image.alt}
          fill
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-cover"
        />
      </div>

      <div className="flex items-center px-gutter py-section-sm md:px-[calc(var(--spacing-gutter)*2)]">
        <div className="max-w-md">
          <p className="eyebrow text-muted">{story.eyebrow}</p>
          <h2 id="story-title" className="mt-4 font-display text-heading">
            {story.title}
          </h2>
          <p className="mt-6 text-body text-muted">{story.body}</p>
          <Link href={story.cta.href} className="btn btn-secondary mt-10">
            {story.cta.label}
          </Link>
        </div>
      </div>
    </section>
  );
}

function Services() {
  return (
    <section aria-labelledby="services-title" className="layout-page py-section">
      <h2 id="services-title" className="sr-only">
        Atelier services
      </h2>
      <ul className="grid gap-x-grid-x gap-y-10 border-t pt-10 sm:grid-cols-2 lg:grid-cols-4">
        {services.map((service) => (
          <li key={service.title} className="lg:pr-8">
            <h3 className="eyebrow">{service.title}</h3>
            <p className="mt-3 text-caption text-muted">{service.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
