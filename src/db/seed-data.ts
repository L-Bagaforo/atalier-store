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
  { slug: "women", title: "Women" },
  { slug: "men", title: "Men" },
  { slug: "unisex", title: "Unisex" },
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
  // ── Women ──────────────────────────────────────────────────────────
  {
    slug: "check-wool-blazer",
    sku: "AT-705112",
    name: "Check wool blazer",
    category: "women",
    price: 1650,
    color: "Grey check",
    badge: "New",
    images: gallery(
      "1608234808654-2a8875faa7fd",
      "Woman in an oversized grey check blazer over a white shirt",
      "Close-up of the blazer's check weave and lapel",
    ),
    description:
      "An oversized, double-breasted blazer in a soft Prince of Wales check. Cut long with relaxed shoulders, it works over a fine knit as easily as a crisp shirt.",
    details: [
      "Oversized fit; take your usual size",
      "Double-breasted front",
      "Flap pockets and a chest welt pocket",
      "Half-lined in cupro",
    ],
    composition: "100% virgin wool; lining: 100% cupro",
    care: "Dry clean only",
    madeIn: "Italy",
    stock: apparelSizes([2, 5, 6, 3, 1]),
  },
  {
    slug: "corduroy-shirt-dress",
    sku: "AT-705147",
    name: "Corduroy shirt dress",
    category: "women",
    price: 980,
    color: "Burgundy",
    images: gallery(
      "1585487000160-6ebcfceb0d03",
      "Woman in a burgundy corduroy shirt dress with long sleeves",
      "Close-up of the dress's fine corduroy wale and buttons",
    ),
    description:
      "A midi shirt dress in fine-wale cotton corduroy, gathered from a buttoned yoke for an easy, swinging shape. Long sleeves and a deep burgundy make it a cold-weather staple.",
    details: [
      "Relaxed fit, midi length",
      "Button-through front",
      "Gathered skirt from a fitted yoke",
      "Side seam pockets",
    ],
    composition: "100% cotton",
    care: "Machine wash cold, inside out",
    madeIn: "Portugal",
    stock: apparelSizes([3, 4, 2, 0, 1]),
  },
  {
    slug: "silk-maxi-dress",
    sku: "AT-705180",
    name: "Silk maxi dress",
    category: "women",
    price: 2100,
    color: "Scarlet",
    badge: "Limited",
    images: gallery(
      "1595777457583-95e059d581b8",
      "Woman twirling in a flowing scarlet maxi dress outdoors",
      "Close-up of the dress's fluid scarlet silk skirt",
    ),
    description:
      "Yards of washed silk georgette fall from a fitted bodice into a full, floor-sweeping skirt. Made in a small run for the season, in a scarlet that catches the light as it moves.",
    details: [
      "Fitted bodice, full skirt",
      "Floor length",
      "Concealed side zip",
      "Fully lined",
    ],
    composition: "100% silk; lining: 100% silk",
    care: "Dry clean only",
    madeIn: "Italy",
    stock: apparelSizes([1, 2, 2, 1, 0]),
  },

  // ── Men ────────────────────────────────────────────────────────────
  {
    slug: "navy-wool-suit-jacket",
    sku: "AT-706031",
    name: "Navy wool suit jacket",
    category: "men",
    price: 2400,
    color: "Navy",
    badge: "New",
    images: gallery(
      "1507679799987-c73779587ccf",
      "Man fastening a navy suit jacket over a white shirt and striped tie",
      "Close-up of the suit jacket's buttons and lapel",
    ),
    description:
      "Our house suit jacket in a fine Super 120s wool, half-canvassed for a clean chest and natural shoulder. A sharp navy that moves from the boardroom to dinner.",
    details: [
      "Tailored fit",
      "Two-button closure, notch lapels",
      "Half-canvas construction",
      "Functioning cuff buttons",
    ],
    composition: "100% Super 120s wool; lining: 100% cupro",
    care: "Dry clean only",
    madeIn: "Italy",
    stock: apparelSizes([1, 4, 6, 5, 2]),
  },
  {
    slug: "cotton-oxford-shirt",
    sku: "AT-706058",
    name: "Cotton Oxford shirt",
    category: "men",
    price: 320,
    color: "Pale blue",
    images: gallery(
      "1620012253295-c15cc3e65df4",
      "Man in a pale blue Oxford shirt and tie with sunglasses",
      "Close-up of the shirt's Oxford weave and collar",
    ),
    description:
      "A crisp shirt in a two-ply Oxford cotton that softens with every wash. A classic point collar and slightly tapered body keep it neat under tailoring or on its own.",
    details: [
      "Slim fit",
      "Point collar",
      "Single-button barrel cuffs",
      "Mother-of-pearl buttons",
    ],
    composition: "100% cotton",
    care: "Machine wash at 30°C",
    madeIn: "Portugal",
    stock: apparelSizes([4, 8, 10, 6, 0]),
  },
  {
    slug: "tapered-cotton-chinos",
    sku: "AT-706094",
    name: "Tapered cotton chinos",
    category: "men",
    price: 390,
    color: "Khaki",
    images: gallery(
      "1473966968600-fa801b869a1a",
      "Man in khaki chinos, a denim jacket and white sneakers",
      "Close-up of the chinos' cotton twill",
    ),
    description:
      "Everyday chinos in a garment-dyed cotton twill with a touch of stretch. Tapered from the knee to sit cleanly over a sneaker or a loafer.",
    details: [
      "Tapered fit, mid rise",
      "Zip fly with button closure",
      "Slant side pockets, welt back pockets",
      "Garment-dyed for a soft hand",
    ],
    composition: "98% cotton, 2% elastane",
    care: "Machine wash cold",
    madeIn: "Portugal",
    stock: apparelSizes([2, 6, 7, 4, 2]),
  },

  // ── Unisex ─────────────────────────────────────────────────────────
  {
    slug: "heavyweight-cotton-t-shirt",
    sku: "AT-707010",
    name: "Heavyweight cotton T-shirt",
    category: "unisex",
    price: 180,
    color: "White",
    images: gallery(
      "1521572163474-6864f9cf17ab",
      "Person wearing a plain white crew-neck T-shirt",
      "Close-up of the T-shirt's dense cotton jersey",
    ),
    description:
      "A boxy crew-neck in a dense 240 gsm cotton jersey that holds its shape. Cut to fit everyone, with a ribbed neckline that stays flat wash after wash.",
    details: [
      "Relaxed, boxy fit",
      "Ribbed crew neck",
      "Dropped shoulders",
      "Pre-shrunk",
    ],
    composition: "100% organic cotton",
    care: "Machine wash at 30°C",
    madeIn: "Portugal",
    stock: apparelSizes([10, 14, 16, 12, 8]),
  },
  {
    slug: "denim-trucker-jacket",
    sku: "AT-707042",
    name: "Denim trucker jacket",
    category: "unisex",
    price: 680,
    color: "Indigo",
    badge: "New",
    images: gallery(
      "1611312449408-fcece27cdbb7",
      "Indigo denim jacket with a brown corduroy collar on a hanger",
      "Close-up of the jacket's corduroy collar and copper buttons",
    ),
    description:
      "A rigid Japanese selvedge denim jacket with a corduroy collar and a warm blanket lining. It starts deep indigo and fades to fit the way you wear it.",
    details: [
      "Regular fit",
      "Corduroy collar",
      "Button-flap chest pockets",
      "Blanket-lined body",
    ],
    composition: "100% cotton denim; lining: wool blend",
    care: "Wash rarely, cold and inside out",
    madeIn: "Japan",
    stock: apparelSizes([1, 3, 4, 3, 2]),
  },
  {
    slug: "straight-leg-selvedge-jeans",
    sku: "AT-707075",
    name: "Straight-leg selvedge jeans",
    category: "unisex",
    price: 420,
    color: "Mid wash",
    images: gallery(
      "1542272604-787c3835535d",
      "Folded pairs of blue jeans stacked on a dark surface",
      "Close-up of the jeans' denim and leather patch",
    ),
    description:
      "Five-pocket jeans in 13.5 oz selvedge denim with a straight leg and a mid rise. Washed once for comfort from the first wear, with plenty of fading still to come.",
    details: [
      "Straight leg, mid rise",
      "Button fly",
      "Selvedge outseam",
      "Leather back patch",
    ],
    composition: "100% cotton denim",
    care: "Wash rarely, cold and inside out",
    madeIn: "Japan",
    stock: apparelSizes([0, 4, 6, 5, 3]),
  },

  // ── Accessories ────────────────────────────────────────────────────
  {
    slug: "leather-bifold-wallet",
    sku: "AT-704315",
    name: "Leather bifold wallet",
    category: "accessories",
    price: 390,
    color: "Cognac",
    images: gallery(
      "1627123424574-724758594e93",
      "Cognac leather bifold wallet against a dark background",
      "Close-up of the wallet's grained leather and stitching",
    ),
    description:
      "A slim bifold in vegetable-tanned leather that darkens to a rich patina. Six card slots and a full-length note compartment, without the bulk.",
    details: [
      "Six card slots",
      "Full-length note compartment",
      "Hand-painted edges",
      "11 × 9 cm closed",
    ],
    composition: "Vegetable-tanned calf leather",
    care: "Condition occasionally with leather balm",
    madeIn: "Italy",
    stock: [{ size: ONE_SIZE, quantity: 9 }],
  },
  {
    slug: "smooth-leather-belt",
    sku: "AT-704342",
    name: "Smooth leather belt",
    category: "accessories",
    price: 340,
    color: "Tan",
    images: gallery(
      "1624222247344-550fb60583dc",
      "Tan leather belt with a silver buckle, close up",
      "Close-up of the belt's leather and buckle",
    ),
    description:
      "A 3.5 cm belt cut from a single piece of full-grain leather, with a brushed silver-tone buckle. Sized in centimetres to your waist measurement.",
    details: [
      "3.5 cm width",
      "Full-grain leather",
      "Brushed silver-tone buckle",
      "Five adjustment holes",
    ],
    composition: "Full-grain calf leather, brass buckle",
    care: "Wipe clean; condition occasionally",
    madeIn: "Spain",
    stock: ["80 cm", "85 cm", "90 cm", "95 cm", "100 cm"].map((size, index) => ({
      size,
      quantity: [2, 5, 6, 3, 0][index],
    })),
  },
  {
    slug: "ribbed-wool-beanie",
    sku: "AT-704368",
    name: "Ribbed wool beanie",
    category: "accessories",
    price: 190,
    color: "Rose",
    badge: "New",
    images: gallery(
      "1576871337632-b9aef4c17ab9",
      "Ribbed knit beanies in rose, brown, green and yellow on a stone surface",
      "Close-up of the beanie's ribbed knit",
    ),
    description:
      "A deep-cuffed beanie knitted in a soft merino rib. Warm without weight, and generous enough to wear slouched or turned up.",
    details: [
      "Deep turn-up cuff",
      "Fine 2×2 rib",
      "Woven label",
      "One size fits most",
    ],
    composition: "100% merino wool",
    care: "Hand wash cold, dry flat",
    madeIn: "Scotland",
    stock: [{ size: ONE_SIZE, quantity: 3 }],
  },

  // ── Original catalog ───────────────────────────────────────────────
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
