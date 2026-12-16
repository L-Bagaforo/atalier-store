/**
 * Editorial and navigation content for the storefront shell and homepage.
 * Product and category data comes from the database (src/db/queries/catalog.ts).
 */
import { type ImageAsset, unsplash } from "./images";

export type Collection = {
  slug: string;
  eyebrow: string;
  title: string;
  href: string;
  image: ImageAsset;
};

export type NavLink = { label: string; href: string };

export const primaryNav: NavLink[] = [
  { label: "New In", href: "/new-in" },
  { label: "Women", href: "/categories/women" },
  { label: "Men", href: "/categories/men" },
  { label: "Handbags", href: "/categories/handbags" },
  { label: "Jewelry", href: "/categories/jewelry" },
];

/**
 * Suggested searches shown in the empty search box and on /search, chosen by
 * the merchandising team. Each should match at least one live product.
 */
export const popularSearches: string[] = ["Leather", "Silk", "Wool", "Denim", "Jacket"];

export const hero = {
  eyebrow: "Spring–Summer 2027",
  title: "The Quiet Hour",
  body: "Soft tailoring, washed linen and sunlit neutrals, cut for long days and unhurried evenings.",
  primary: { label: "Discover the collection", href: "/collections/spring-summer-2027" },
  secondary: { label: "Shop women", href: "/categories/women" },
  image: unsplash(
    "1617019114583-affb34d1b3cd",
    "Woman in a white belted shirt dress and dark sunglasses against a sunlit stone wall",
  ),
};

export const featuredCollections: Collection[] = [
  {
    slug: "women",
    eyebrow: "Women",
    title: "Tailored outerwear",
    href: "/categories/women",
    image: unsplash(
      "1539533018447-63fcce2678e3",
      "Woman in a camel belted trench coat walking down stone steps",
    ),
  },
  {
    slug: "men",
    eyebrow: "Men",
    title: "The modern suit",
    href: "/categories/men",
    image: unsplash(
      "1617137968427-85924c800a22",
      "Man in a navy suit and white shirt walking past a glass facade",
    ),
  },
];

/**
 * Photography for the homepage "Shop by category" tiles, keyed by category
 * slug. Titles and links come from the database; a category without an image
 * here is not shown as a tile.
 */
export const categoryImages: Record<string, ImageAsset> = {
  "ready-to-wear": unsplash(
    "1445205170230-053b83016050",
    "Neutral knitwear and coats on a boutique rail",
  ),
  handbags: unsplash("1566150905458-1bf1fc113f0d", "Pink leather chain shoulder bag on a white plinth"),
  shoes: unsplash("1543163521-1bf539c55dd2", "Blue floral print stiletto pumps against a blue wall"),
  jewelry: unsplash("1515562141207-7a88fb7ce338", "Pearl necklace in an open jewelry box"),
};

export const campaign = {
  eyebrow: "The Summer Campaign",
  title: "Lightness, in motion",
  cta: { label: "Explore the campaign", href: "/collections/summer-campaign" },
  image: unsplash(
    "1581044777550-4cfa60707c03",
    "Woman in a voluminous pink polka-dot dress standing in a golden field",
  ),
};

export const story = {
  eyebrow: "The Journal",
  title: "Linen, sea air and a slower season",
  body: "Our summer edit was designed on the coast: fluid prints, breathable weaves and silhouettes that move with the wind. Read the story behind the collection and the ateliers that make it.",
  cta: { label: "Read the story", href: "/journal/a-slower-season" },
  image: unsplash(
    "1496747611176-843222e1e57c",
    "Floral wrap dress caught by the wind on a seaside promenade",
  ),
};

export const services = [
  {
    title: "Complimentary shipping",
    body: "Free express delivery and returns on every order.",
  },
  {
    title: "Personalization",
    body: "Add initials to leather goods in our partner ateliers.",
  },
  {
    title: "Book an appointment",
    body: "Shop in store or by video with a client advisor.",
  },
  {
    title: "Gift wrapping",
    body: "Every order arrives in our signature packaging.",
  },
];

export const footerNav: { title: string; links: NavLink[] }[] = [
  {
    title: "Client Services",
    links: [
      { label: "Contact us", href: "/contact" },
      { label: "Shipping", href: "/services/shipping" },
      { label: "Returns", href: "/services/returns" },
      { label: "Track an order", href: "/account/orders" },
      { label: "FAQ", href: "/faq" },
    ],
  },
  {
    title: "The Company",
    links: [
      { label: "About Atelier", href: "/about" },
      { label: "Sustainability", href: "/sustainability" },
      { label: "Careers", href: "/careers" },
      { label: "Store locator", href: "/stores" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy policy", href: "/legal/privacy" },
      { label: "Terms of sale", href: "/legal/terms" },
      { label: "Cookie settings", href: "/legal/cookies" },
      { label: "Accessibility", href: "/accessibility" },
    ],
  },
];
