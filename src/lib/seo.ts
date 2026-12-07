import type { Metadata, MetadataRoute } from "next";
import { products, type Product } from "@/lib/catalog";

/** Apex origin. Canonical URLs and the sitemap use this host. */
export const siteUrl = "https://berryfuse.com";

export const titleSuffix = " · Berry Fuse";
export const titleTemplate = `%s${titleSuffix}`;

export type ShareImage = {
  url: string;
  alt: string;
  width: number;
  height: number;
};

const homeLineupImage: ShareImage = {
  url: "/hero/home-lineup-1920.webp",
  width: 1920,
  height: 1080,
  alt: "Six chilled Berry Fuse cans with fruit at their feet under a flowering branch: Blackberry and Lime, Strawberry and Hibiscus, Blueberry and Lemon, Raspberry and Peach, Cranberry and Orange, and Black Cherry and Raspberry.",
};

const lineupImage: ShareImage = {
  url: "/hero/flavors-beach-1920.webp",
  width: 1920,
  height: 1080,
  alt: "Two people on a beach toasting with Blackberry and Lime and Strawberry and Hibiscus cans, beside a cooler holding Blueberry and Lemon, Raspberry and Peach, Cranberry and Orange, and Black Cherry and Raspberry.",
};

export type PublicPage = {
  path: string;
  title: string;
  description: string;
  absoluteTitle?: boolean;
  image: ShareImage;
};

/** Real public pages, in sitemap order. Flavor URLs are added from the catalog. */
export const publicPages = {
  home: {
    path: "/",
    title: "Berry Fuse",
    absoluteTitle: true,
    description: "Six sparkling flavor pairings. One refreshingly simple idea. Coming soon from Berry Fuse.",
    image: homeLineupImage,
  },
  flavors: {
    path: "/flavors",
    title: "Flavors",
    description: "Six Berry Fuse sparkling pairings. Descriptions are provisional while the drinks are in development.",
    image: lineupImage,
  },
  build: {
    path: "/build",
    title: "Build your six",
    description: "Choose up to six Berry Fuse cans. This does not place an order.",
    image: homeLineupImage,
  },
  story: {
    path: "/story",
    title: "Our Story | Berry Fuse™ Sparkling",
    absoluteTitle: true,
    description:
      "Meet the founder of Berry Fuse and discover the Middle Tennessee story behind our sparkling flavor pairings, real berry juice and commitment to simple ingredients.",
    image: homeLineupImage,
  },
  faq: {
    path: "/faq",
    title: "FAQ",
    description: "Questions about Berry Fuse while the drinks are still in development.",
    image: homeLineupImage,
  },
  contact: {
    path: "/contact",
    title: "Contact",
    description: "Contact Berry Fuse. Messages are not being collected yet.",
    image: homeLineupImage,
  },
  retailers: {
    path: "/retailers",
    title: "Become a Retail Partner | Berry Fuse™",
    absoluteTitle: true,
    description:
      "Interested in carrying Berry Fuse sparkling drinks? Meet our Middle Tennessee brand and tell us what you'd like to stock.",
    image: homeLineupImage,
  },
  privacy: {
    path: "/privacy",
    title: "Privacy",
    description: "What this Berry Fuse site stores, and what it does not.",
    image: homeLineupImage,
  },
} as const satisfies Record<string, PublicPage>;

/** Paths that must stay out of the sitemap and out of the index. */
export const privatePathPrefixes = ["/api/", "/bag", "/review", "/admin", "/retailers/"] as const;

export function canonicalUrl(path: string): string {
  if (path === "/" || path === "") return siteUrl;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${siteUrl}${normalized}`;
}

export function socialTitle(title: string, absoluteTitle = false): string {
  return absoluteTitle ? title : `${title}${titleSuffix}`;
}

export function indexablePaths(): string[] {
  return [
    publicPages.home.path,
    publicPages.flavors.path,
    ...products.map((product) => `/flavors/${product.slug}`),
    publicPages.build.path,
    publicPages.story.path,
    publicPages.faq.path,
    publicPages.contact.path,
    publicPages.retailers.path,
    publicPages.privacy.path,
  ];
}

/** `/retailers` itself is public; everything under it (sign-in, portal) is private. */
export function isPrivatePath(path: string): boolean {
  return privatePathPrefixes.some((prefix) => path === prefix || path.startsWith(prefix));
}

export function flavorDescription(product: Pick<Product, "name" | "descriptor">): string {
  return `${product.name}. ${product.descriptor}. A Berry Fuse sparkling pairing still in development.`;
}

export function pageMetadata(page: PublicPage): Metadata {
  const url = canonicalUrl(page.path);
  const title = socialTitle(page.title, page.absoluteTitle);
  const landscape = page.image.width >= page.image.height;
  return {
    title: page.absoluteTitle ? { absolute: page.title } : page.title,
    description: page.description,
    alternates: { canonical: url },
    robots: { index: true, follow: true },
    openGraph: {
      title,
      description: page.description,
      url,
      siteName: "Berry Fuse",
      locale: "en_US",
      type: "website",
      images: [
        {
          url: page.image.url,
          alt: page.image.alt,
          width: page.image.width,
          height: page.image.height,
          type: "image/webp",
        },
      ],
    },
    twitter: {
      card: landscape ? "summary_large_image" : "summary",
      title,
      description: page.description,
      images: [page.image.url],
    },
  };
}

export function flavorMetadata(product: Product): Metadata {
  return pageMetadata({
    path: `/flavors/${product.slug}`,
    title: product.name,
    description: flavorDescription(product),
    image: {
      url: product.image.src,
      alt: product.image.alt,
      width: product.image.width,
      height: product.image.height,
    },
  });
}

export function privateMetadata({ title, description }: { title: string; description?: string }): Metadata {
  return {
    title,
    ...(description ? { description } : {}),
    robots: { index: false, follow: true },
  };
}

export function sitemapEntries(): MetadataRoute.Sitemap {
  return indexablePaths().map((path) => ({ url: canonicalUrl(path) }));
}

export function robotsPolicy(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: "/api/",
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
