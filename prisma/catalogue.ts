/**
 * B&A Beauty product catalogue — 110 products across six categories.
 * Shared by `prisma/seed.ts` (fresh database) and
 * `scripts/sync-catalogue.ts` (updates an existing database in place).
 */

const U = (id: string) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=2000&q=90`;

export type CatalogueCategory = {
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  images: string[];
  basePrice: number;
  priceStep: number;
  /** How variants are generated for products in this category. */
  variantKind: "lip" | "face" | "eye" | "size" | "standard";
};

export const CATEGORIES: CatalogueCategory[] = [
  {
    name: "Skincare",
    slug: "skincare",
    description: "Serums, creams, cleansers & glow essentials",
    sortOrder: 1,
    images: [
      U("photo-1608571423902-eed4a5ad8108"),
      U("photo-1601049541289-9b1b7bbbfe19"),
      U("photo-1617897903246-719242758050"),
      U("photo-1607602132700-068258431c6c"),
      U("photo-1619451334792-150fd785ee74"),
    ],
    basePrice: 1899,
    priceStep: 200,
    variantKind: "standard",
  },
  {
    name: "Makeup",
    slug: "makeup",
    description: "Lips, face & eyes — shades for every skin tone",
    sortOrder: 2,
    images: [
      U("photo-1625093742435-6fa192b6fb10"),
      U("photo-1583241800698-e8ab01830a07"),
      U("photo-1596704017254-9b121068fb31"),
      U("photo-1503236823255-94609f598e71"),
      U("photo-1596462502278-27bfdc403348"),
      U("photo-1512496015851-a90fb38ba796"),
      U("photo-1522335789203-aabd1fc54bc9"),
    ],
    basePrice: 1499,
    priceStep: 150,
    variantKind: "lip",
  },
  {
    name: "Hair Care",
    slug: "hair-care",
    description: "Shampoos, oils, serums & masks",
    sortOrder: 3,
    images: [
      U("photo-1631729371254-42c2892f0e6e"),
      U("photo-1629198735660-e39ea93f5c18"),
      U("photo-1611930022073-b7a4ba5fcccd"),
    ],
    basePrice: 1299,
    priceStep: 150,
    variantKind: "standard",
  },
  {
    name: "Fragrances",
    slug: "fragrances",
    description: "Eau de parfum for every mood",
    sortOrder: 4,
    images: [U("photo-1615634260167-c8cdede054de")],
    basePrice: 3999,
    priceStep: 300,
    variantKind: "size",
  },
  {
    name: "Body Care",
    slug: "body-care",
    description: "Lotions, scrubs, washes & mists",
    sortOrder: 5,
    images: [
      U("photo-1620916566398-39f1143ab7be"),
      U("photo-1556229010-6c3f2c9ca5f8"),
      U("photo-1567721913486-6585f069b332"),
      U("photo-1515377905703-c4788e51af15"),
    ],
    basePrice: 1199,
    priceStep: 100,
    variantKind: "standard",
  },
  {
    name: "Beauty Tools & Accessories",
    slug: "beauty-tools-accessories",
    description: "Brushes, sponges, mirrors & pouches",
    sortOrder: 6,
    images: [
      U("photo-1527799820374-dcf8d9d4a388"),
      U("photo-1600428877878-1a0fd85beda8"),
      U("photo-1631730486784-5456119f69ae"),
    ],
    basePrice: 799,
    priceStep: 150,
    variantKind: "standard",
  },
];

/** Product names exactly as listed in the B&A Beauty Product Catalogue. */
export const PRODUCT_NAMES: Record<string, string[]> = {
  skincare: [
    "Glow Serum",
    "Radiance Cream",
    "Hydra Moisturizer",
    "Vitamin C Serum",
    "Pure Cleanser",
    "Rose Toner",
    "Night Repair Cream",
    "Glow Face Wash",
    "Hydrating Mist",
    "Skin Revive Mask",
    "Dewy Glow Serum",
    "Aqua Boost Gel",
    "Pearl Radiance Cream",
    "Clear Skin Toner",
    "Gentle Foam Cleanser",
    "Collagen Glow Mask",
    "Rose Water Essence",
    "Daily Defense Moisturizer",
    "Brightening Eye Cream",
    "Deep Hydration Gel",
    "Skin Comfort Balm",
    "Fresh Start Cleanser",
    "Glow Drops",
    "Overnight Recovery Serum",
    "Soft Radiance Sunscreen",
  ],
  makeup: [
    "Velvet Matte Lipstick",
    "Flawless Foundation",
    "Rosy Blush",
    "Glam Eyeshadow Palette",
    "Shine Lip Gloss",
    "Perfect Concealer",
    "Silk Compact Powder",
    "Lash Volume Mascara",
    "Soft Touch Highlighter",
    "Lip Tint",
    "Nude Perfection Lipstick",
    "Cherry Kiss Lip Tint",
    "Diamond Glow Highlighter",
    "Cloud Touch Blush",
    "Magic Blend Primer",
    "Satin Finish Foundation",
    "Bold Beauty Kajal",
    "Define Me Eyeliner",
    "Flutter Lash Mascara",
    "Golden Hour Palette",
    "Sugar Plum Lip Gloss",
    "Peach Perfect Blush",
    "Velvet Touch Compact",
    "Glam Finish Setting Spray",
    "Bare Beauty Lip Liner",
  ],
  "hair-care": [
    "Silk Shine Serum",
    "Nourish Shampoo",
    "Smooth Conditioner",
    "Herbal Hair Oil",
    "Deep Repair Hair Mask",
    "Argan Silk Hair Oil",
    "Keratin Smooth Serum",
    "Coconut Care Shampoo",
    "Hair Revival Mask",
    "Frizz Control Cream",
    "Root Nourish Tonic",
    "Glossy Locks Spray",
    "Scalp Care Shampoo",
    "Silk Touch Conditioner",
    "Hair Repair Elixir",
  ],
  fragrances: [
    "Golden Aura",
    "Midnight Bloom",
    "Rose Elegance",
    "Velvet Dream",
    "Pure Essence",
    "Blush Paradise",
    "Crystal Rose",
    "Ocean Breeze",
    "Royal Jasmine",
    "Sweet Vanilla",
    "Floral Whisper",
    "Pink Serenity",
    "Amber Elegance",
    "Dreamy Blossom",
    "Elegant Oud",
  ],
  "body-care": [
    "Soft Glow Body Lotion",
    "Cocoa Butter Cream",
    "Refreshing Body Wash",
    "Sugar Scrub",
    "Silky Body Mist",
    "Vanilla Silk Lotion",
    "Rose Petal Scrub",
    "Coconut Bliss Body Butter",
    "Velvet Touch Shower Gel",
    "Shea Glow Cream",
    "Fresh Bloom Body Mist",
    "Strawberry Kiss Lotion",
    "Cocoa Dream Body Wash",
    "Lavender Calm Cream",
    "Tropical Glow Scrub",
  ],
  "beauty-tools-accessories": [
    "Beauty Blender",
    "Makeup Brush Set",
    "Glam Mirror",
    "Makeup Pouch",
    "Beauty Essentials Kit",
    "Flawless Beauty Sponge",
    "Pro Makeup Brush Kit",
    "Mini Travel Mirror",
    "Luxe Makeup Organizer",
    "Precision Brow Kit",
    "Glam Beauty Pouch",
    "Crystal Hair Clips",
    "Elegant Makeup Bag",
    "Soft Blend Powder Puff",
    "Beauty Travel Essentials",
  ],
};

export const BRAND_PREFIX = "B&A";

const LIP_SHADES = [
  { name: "Rose Nude", hex: "#C48B7A" },
  { name: "Berry Crush", hex: "#8B3A4A" },
  { name: "Coral Sunset", hex: "#E07A5F" },
  { name: "Classic Red", hex: "#A4161A" },
];
const FACE_SHADES = [
  { name: "Porcelain", hex: "#F1D3BC" },
  { name: "Warm Ivory", hex: "#E3B98F" },
  { name: "Honey Beige", hex: "#C99567" },
  { name: "Golden Tan", hex: "#A8714A" },
  { name: "Deep Mocha", hex: "#5C4033" },
];
const CHEEK_SHADES = [
  { name: "Soft Peach", hex: "#F4A88A" },
  { name: "Rosy Pink", hex: "#D9788A" },
  { name: "Champagne", hex: "#E8D5B7" },
];
const EYE_SHADES = [
  { name: "Jet Black", hex: "#111111" },
  { name: "Deep Brown", hex: "#4A2F23" },
];
const SIZES = [
  { name: "30 ml", hex: "#E8D5B7", priceDelta: 0 },
  { name: "50 ml", hex: "#D4A574", priceDelta: 1500 },
  { name: "100 ml", hex: "#85513F", priceDelta: 3500 },
];

export type CatalogueVariant = {
  shadeName: string;
  shadeHex: string;
  priceOverridePkr: number | null;
};

export type CatalogueProduct = {
  name: string;
  slug: string;
  description: string;
  categorySlug: string;
  basePricePkr: number;
  compareAtPkr: number;
  images: string[];
  badges: string[];
  isFeatured: boolean;
  variants: CatalogueVariant[];
};

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function makeupVariants(name: string): CatalogueVariant[] {
  const n = name.toLowerCase();
  let list: { name: string; hex: string }[];
  if (/lip|gloss|tint/.test(n)) list = LIP_SHADES;
  else if (/foundation|concealer|powder|compact|primer/.test(n)) list = FACE_SHADES;
  else if (/blush|highlighter/.test(n)) list = CHEEK_SHADES;
  else if (/kajal|eyeliner|mascara/.test(n)) list = EYE_SHADES;
  else if (/palette/.test(n)) list = [{ name: "Signature Palette", hex: "#B08AAA" }];
  else list = [{ name: "Universal", hex: "#E8D5B7" }];
  return list.map((s) => ({
    shadeName: s.name,
    shadeHex: s.hex,
    priceOverridePkr: null,
  }));
}

function variantsFor(
  category: CatalogueCategory,
  name: string,
  price: number
): CatalogueVariant[] {
  switch (category.variantKind) {
    case "lip":
    case "face":
    case "eye":
      return makeupVariants(name);
    case "size":
      return SIZES.map((s) => ({
        shadeName: s.name,
        shadeHex: s.hex,
        priceOverridePkr: s.priceDelta ? price + s.priceDelta : null,
      }));
    default:
      return [
        { shadeName: "Standard", shadeHex: "#E8D5B7", priceOverridePkr: null },
      ];
  }
}

const DESCRIPTIONS: Record<string, (name: string) => string> = {
  skincare: (n) =>
    `${n} — a gentle, skin-loving formula from B&A Beauty for a healthy, radiant complexion. Suitable for daily use.`,
  makeup: (n) =>
    `${n} — buildable, long-wearing colour from B&A Beauty, made for every Pakistani skin tone and every occasion.`,
  "hair-care": (n) =>
    `${n} — nourishing B&A Beauty hair care for soft, shiny and manageable hair, from root to tip.`,
  fragrances: (n) =>
    `${n} — a B&A Beauty eau de parfum with a long-lasting, elegant trail. Choose 30, 50 or 100 ml.`,
  "body-care": (n) =>
    `${n} — indulgent B&A Beauty body care that leaves skin soft, smooth and delicately scented.`,
  "beauty-tools-accessories": (n) =>
    `${n} — a B&A Beauty essential, thoughtfully designed for effortless everyday beauty and travel.`,
};

export function buildCatalogue(): CatalogueProduct[] {
  const out: CatalogueProduct[] = [];
  for (const category of CATEGORIES) {
    const names = PRODUCT_NAMES[category.slug] ?? [];
    names.forEach((shortName, i) => {
      const name = `${BRAND_PREFIX} ${shortName}`;
      const price = category.basePrice + (i % 5) * category.priceStep;
      out.push({
        name,
        slug: slugify(`BA ${shortName}`),
        description: DESCRIPTIONS[category.slug](name),
        categorySlug: category.slug,
        basePricePkr: price,
        compareAtPkr: price + 400,
        images: [category.images[i % category.images.length]],
        badges: i === 0 ? ["Best Seller"] : i === 1 ? ["New"] : [],
        isFeatured: i < 2,
        variants: variantsFor(category, name, price),
      });
    });
  }
  return out;
}

export function skuFor(productIndex: number, variantIndex: number) {
  return `BAB-${String(productIndex + 1).padStart(3, "0")}-${variantIndex + 1}`;
}
