/**
 * Sample catalog loaded by `npm run db:seed` (src/db/seed.ts).
 * Uses relative imports only, so it runs outside Next.js under tsx.
 */
import { type ImageAsset, unsplash, unsplashDetail } from "../lib/images";

export type SeedCategory = { slug: string; title: string };

export type SeedProduct = {
  slug: string;
  sku: string;
  name: string;
  category: string;
  /** Whole US dollars; stored as cents. */
  price: number;
  color: string;
  images: [ImageAsset, ...ImageAsset[]];
  description: string;
  details: string[];
  composition: string;
  care: string;
  madeIn: string;
  /** Sizes in display order. */
  stock: { size: string; quantity: number }[];
  badge?: string;
};

const ONE_SIZE = "One size";

/** In display order. */
export const seedCategories: SeedCategory[] = [
  { slug: "ready-to-wear", title: "Ready-to-Wear" },
  { slug: "handbags", title: "Handbags" },
  { slug: "shoes", title: "Shoes" },
  { slug: "jewelry", title: "Jewelry" },
  { slug: "accessories", title: "Accessories" },
];

/** Primary view + centered close-up of the same photo. */
function gallery(photoId: string, alt: string, detailAlt: string): SeedProduct["images"] {
  return [unsplash(photoId, alt), unsplashDetail(photoId, detailAlt)];
}

const apparelSizes = (stock: [number, number, number, number, number]) =>
  ["XS", "S", "M", "L", "XL"].map((size, index) => ({ size, quantity: stock[index] }));

const shoeSizes = (from: number, stock: number[]) =>
  stock.map((quantity, index) => ({ size: `EU ${from + index}`, quantity }));

/** Newest first: the seed gives earlier entries a later `created_at`. */
export const seedProducts: SeedProduct[] = [
  {
    slug: "satin-bomber-jacket",
    sku: "AT-701245",
    name: "Satin bomber jacket",
    category: "ready-to-wear",
    price: 1450,
    color: "Rust",
    badge: "New",
    images: gallery(
      "1591047139829-d91aecb6caea",
      "Rust satin bomber jacket on a hanger",
      "Close-up of the bomber jacket's zip and ribbed collar",
    ),
    description:
      "A relaxed bomber cut from fluid silk satin with a soft sheen. Ribbed trims and a tonal zip keep the silhouette clean, while the light lining makes it easy to layer from early spring into evening.",
    details: [
      "Relaxed fit, true to size",
      "Ribbed collar, cuffs and hem",
      "Two-way metal zip",
      "Welt pockets and a utility sleeve pocket",
    ],
    composition: "100% silk; lining 100% cupro",
    care: "Dry clean only",
    madeIn: "Italy",
    stock: apparelSizes([2, 5, 0, 4, 1]),
  },
  {
    slug: "leather-biker-jacket",
    sku: "AT-701388",
    name: "Leather biker jacket",
    category: "ready-to-wear",
    price: 3200,
    color: "Black",
    badge: "New",
    images: gallery(
      "1520975954732-35dd22299614",
      "Man wearing a black leather biker jacket and sunglasses in front of a brick wall",
      "Close-up of the biker jacket's lapels, silver snaps and zip",
    ),
    description:
      "Our signature biker in supple lambskin, finished with polished silver-tone hardware. The asymmetric zip and notched lapels give it an assured line that softens with every wear.",
    details: [
      "Fitted through the body",
      "Asymmetric front zip",
      "Zipped cuffs and three zip pockets",
      "Fully lined",
    ],
    composition: "100% lambskin; lining 100% viscose",
    care: "Specialist leather clean",
    madeIn: "Italy",
    stock: apparelSizes([1, 0, 2, 1, 0]),
  },
  {
    slug: "silk-jogger-trousers",
    sku: "AT-702016",
    name: "Silk jogger trousers",
    category: "ready-to-wear",
    price: 980,
    color: "Dusty pink",
    images: gallery(
      "1594633312681-425c7b97ccd1",
      "Dusty pink silk trousers with patch pockets",
      "Close-up of the silk trousers' fluid drape",
    ),
    description:
      "Tailoring in a softer register: heavyweight silk crêpe cut into a tapered jogger with an elasticated waist and cuffs. Wear with a sandal by day or a fine knit in the evening.",
    details: [
      "High rise with an elasticated waistband",
      "Tapered leg with elasticated cuffs",
      "Patch pockets with button flaps",
    ],
    composition: "100% silk crêpe",
    care: "Dry clean only",
    madeIn: "Portugal",
    stock: apparelSizes([0, 0, 2, 0, 0]),
  },
  {
    slug: "crochet-fringe-poncho",
    sku: "AT-702233",
    name: "Crochet fringe poncho",
    category: "ready-to-wear",
    price: 1150,
    color: "Ivory",
    badge: "Limited",
    images: gallery(
      "1434389677669-e08b4cac3105",
      "Ivory crochet poncho with fringe on a wooden hanger",
      "Close-up of the poncho's open crochet stitch",
    ),
    description:
      "Hand-crocheted in an open stitch from organic cotton, finished with a knotted fringe. Each piece takes two days to make, so quantities are limited every season.",
    details: [
      "One size, relaxed drape",
      "V-neckline",
      "Hand-knotted fringe hem",
      "Limited edition",
    ],
    composition: "100% organic cotton",
    care: "Hand wash cold, dry flat",
    madeIn: "Peru",
    stock: [{ size: ONE_SIZE, quantity: 0 }],
  },
  {
    slug: "panelled-runner-sneaker",
    sku: "AT-703104",
    name: "Panelled runner sneaker",
    category: "shoes",
    price: 890,
    color: "Multicolor",
    badge: "New",
    images: gallery(
      "1560769629-975ec94e6a86",
      "Multicolor panelled sneakers with red laces on white plinths",
      "Close-up of the sneaker's suede panels and sculpted sole",
    ),
    description:
      "A chunky runner built from suede, leather and technical mesh panels in an unexpected palette, set on a sculpted rubber sole for all-day cushioning.",
    details: [
      "Suede, leather and mesh upper",
      "Padded collar with pull tab",
      "Sculpted rubber sole, 4 cm",
      "Contrast red laces included",
    ],
    composition: "Upper: calf suede, leather, polyester mesh; sole: rubber",
    care: "Wipe clean with a soft dry cloth",
    madeIn: "Italy",
    stock: shoeSizes(38, [3, 6, 8, 0, 5, 2, 1]),
  },
  {
    slug: "textured-leather-derby",
    sku: "AT-703327",
    name: "Textured leather derby",
    category: "shoes",
    price: 1050,
    color: "Cognac",
    images: gallery(
      "1614252235316-8c857d38b5f4",
      "Close-up of cognac textured leather derby shoes",
      "Detail of the derby's woven-texture leather and stitching",
    ),
    description:
      "A classic derby in cognac calf leather with a woven-effect emboss, Blake-stitched for a close, flexible sole. Polished by hand for depth of color.",
    details: [
      "Open lacing with waxed cotton laces",
      "Leather lining and insole",
      "Blake-stitched leather sole",
    ],
    composition: "100% calf leather",
    care: "Polish with neutral cream; use shoe trees",
    madeIn: "Spain",
    stock: shoeSizes(40, [2, 4, 6, 3, 0, 1]),
  },
  {
    slug: "round-metal-sunglasses",
    sku: "AT-704051",
    name: "Round metal sunglasses",
    category: "accessories",
    price: 495,
    color: "Gold / Green",
    images: gallery(
      "1511499767150-a48a237f0083",
      "Gold round-frame sunglasses with green lenses on marble",
      "Close-up of the sunglasses' gold frame and green lens",
    ),
    description:
      "Lightweight round frames in gold-finished titanium with green mineral glass lenses. A refined everyday pair with adjustable nose pads for a precise fit.",
    details: [
      "Titanium frame, gold finish",
      "Mineral glass lenses, 100% UV protection",
      "Adjustable nose pads",
      "Leather case included",
    ],
    composition: "Titanium, mineral glass",
    care: "Clean with the microfiber cloth provided",
    madeIn: "Japan",
    stock: [{ size: ONE_SIZE, quantity: 12 }],
  },
  {
    slug: "minimal-leather-watch",
    sku: "AT-704290",
    name: "Minimal leather-strap watch",
    category: "accessories",
    price: 1850,
    color: "Rose gold / Taupe",
    images: gallery(
      "1524592094714-0f0654e20314",
      "Rose gold watch with a white dial and taupe leather strap held in a hand",
      "Close-up of the watch's white dial and rose gold case",
    ),
    description:
      "A pared-back dial in a slim rose gold case, set on a taupe calf leather strap. Swiss quartz movement and sapphire crystal make it as dependable as it is discreet.",
    details: [
      "36 mm case, 7 mm thick",
      "Swiss quartz movement",
      "Sapphire crystal, water resistant to 30 m",
      "Interchangeable leather strap",
    ],
    composition: "Rose gold-plated steel, sapphire crystal, calf leather",
    care: "Avoid prolonged contact with water",
    madeIn: "Switzerland",
    stock: [{ size: ONE_SIZE, quantity: 2 }],
  },
];
