import { commerceConfig, type SkuConfig } from "@/config/commerce";
import tokens from "@/data/tokens.json";

export const LINEUP_IMAGE = {
  src: "/products/vintage-orchard.webp",
  width: 1774,
  height: 887,
  alt: "Six concept cans in a row: Blackberry and Lime, Strawberry and Hibiscus, Blueberry and Lemon, Raspberry and Peach, Cranberry and Orange, and Black Cherry and Raspberry.",
} as const;

const CAN_WIDTH = 1080;
const CAN_HEIGHT = 1350;
const CUTOUT_WIDTH = 500;
const CUTOUT_HEIGHT = 1120;

const SLUG_BY_NAME: Record<string, string> = {
  "Blackberry + Lime": "blackberry-lime",
  "Strawberry + Hibiscus": "strawberry-hibiscus",
  "Blueberry + Lemon": "blueberry-lemon",
  "Raspberry + Peach": "raspberry-peach",
  "Cranberry + Orange": "cranberry-orange",
  "Black Cherry + Raspberry": "black-cherry-raspberry",
};

type ColorName = keyof typeof tokens.colors;

export type Product = {
  slug: string;
  name: string;
  berry: string;
  partner: string;
  surface: string;
  first: string;
  second: string;
  surfaceHex: string;
  firstHex: string;
  secondHex: string;
  priceCents: number | null;
  currency: string;
  size: string | null;
  inventory: number | null;
  priceId: string | null;
  descriptor: string;
  editorial: string;
  /** Set when a halo-free transparent cutout exists. Null keeps a replaceable slot. */
  cutout: { src: string; width: number; height: number } | null;
  cutoutFile: string;
  image: {
    src: string;
    width: number;
    height: number;
    alt: string;
  };
};

const PROFILES: Record<string, { descriptor: string; editorial: string }> = {
  "blackberry-lime": {
    descriptor: "Deep & zesty",
    editorial: "Blackberry paired with lime. This sparkling combination is still in development.",
  },
  "strawberry-hibiscus": {
    descriptor: "Sweet & floral",
    editorial: "Strawberry paired with hibiscus. This sparkling combination is still in development.",
  },
  "blueberry-lemon": {
    descriptor: "Bright & tangy",
    editorial: "Blueberry paired with lemon. This sparkling combination is still in development.",
  },
  "raspberry-peach": {
    descriptor: "Juicy & mellow",
    editorial: "Raspberry paired with peach. This sparkling combination is still in development.",
  },
  "cranberry-orange": {
    descriptor: "Tart & lively",
    editorial: "Cranberry paired with orange. This sparkling combination is still in development.",
  },
  "black-cherry-raspberry": {
    descriptor: "Rich & bold",
    editorial: "Black cherry paired with raspberry. This sparkling combination is still in development.",
  },
};

function hex(name: string): string {
  const value = tokens.colors[name as ColorName];
  if (!value) throw new Error(`Unknown Berry Fuse color: ${name}`);
  return value;
}

function skuFor(slug: string): SkuConfig {
  const sku = commerceConfig.skus[slug as keyof typeof commerceConfig.skus];
  if (!sku) throw new Error(`Missing commerce config for ${slug}`);
  return sku;
}

function buildCatalog(): Product[] {
  return Object.entries(tokens.flavors).map(([name, flavor]) => {
    const slug = SLUG_BY_NAME[name];
    if (!slug) throw new Error(`Missing slug for ${name}`);
    const [berry, partner] = name.split(" + ");
    if (!berry || !partner) throw new Error(`Flavor name must pair two parts: ${name}`);
    const sku = skuFor(slug);
    const profile = PROFILES[slug];
    if (!profile) throw new Error(`Missing flavor profile for ${slug}`);
    return {
      slug,
      name,
      berry,
      partner,
      surface: flavor.surface,
      first: flavor.first,
      second: flavor.second,
      surfaceHex: hex(flavor.surface),
      firstHex: hex(flavor.first),
      secondHex: hex(flavor.second),
      priceCents: sku.priceCents,
      currency: commerceConfig.currency,
      size: sku.size,
      inventory: sku.inventory,
      priceId: sku.priceId,
      descriptor: profile.descriptor,
      editorial: profile.editorial,
      cutout: {
        src: `/products/transparent/${slug}.webp`,
        width: CUTOUT_WIDTH,
        height: CUTOUT_HEIGHT,
      },
      cutoutFile: `/products/transparent/${slug}.webp`,
      image: {
        src: `/products/cans/${slug}.webp`,
        width: CAN_WIDTH,
        height: CAN_HEIGHT,
        alt: `Studio photo of the Berry Fuse ${name} sparkling can.`,
      },
    };
  });
}

export const products: Product[] = buildCatalog();

export const slugs: string[] = products.map((product) => product.slug);

export const packSize = commerceConfig.packSize;

export function getProduct(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}

export function otherProducts(slug: string): Product[] {
  return products.filter((product) => product.slug !== slug);
}

export function productName(slug: string): string {
  return getProduct(slug)?.name ?? "Can";
}
