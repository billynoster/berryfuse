import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { products } from "@/lib/catalog";
import {
  canonicalUrl,
  flavorMetadata,
  indexablePaths,
  isPrivatePath,
  pageMetadata,
  privatePathPrefixes,
  publicPages,
  robotsPolicy,
  siteUrl,
  sitemapEntries,
} from "@/lib/seo";

describe("search indexing", () => {
  it("lists the real public URLs on the apex host", () => {
    const paths = indexablePaths();
    expect(paths).toEqual([
      "/",
      "/flavors",
      ...products.map((product) => `/flavors/${product.slug}`),
      "/build",
      "/story",
      "/faq",
      "/contact",
      "/retailers",
      "/privacy",
    ]);
    expect(new Set(paths).size).toBe(paths.length);
    expect(products).toHaveLength(6);

    const urls = sitemapEntries().map((entry) => entry.url);
    expect(urls).toEqual(paths.map((path) => canonicalUrl(path)));
    expect(urls[0]).toBe("https://berryfuse.com");
    for (const url of urls) {
      expect(url.startsWith(`${siteUrl}/`) || url === siteUrl).toBe(true);
      expect(url).not.toContain("www.");
      expect(url.endsWith("/")).toBe(false);
    }
  });

  it("omits admin, api, bag, review, and draft routes", () => {
    const paths = indexablePaths();
    for (const path of paths) {
      expect(isPrivatePath(path)).toBe(false);
      expect(path.startsWith("/admin")).toBe(false);
      expect(path.startsWith("/api")).toBe(false);
      expect(path.startsWith("/draft")).toBe(false);
      expect(path).not.toBe("/bag");
      expect(path).not.toBe("/review");
      expect(path).not.toBe("/shop");
    }
    expect(privatePathPrefixes).toEqual(["/api/", "/bag", "/review", "/admin", "/retailers/"]);
    expect(isPrivatePath("/retailers")).toBe(false);
    for (const path of ["/retailers/sign-in", "/retailers/dashboard", "/retailers/auth/callback", "/admin/retailers"]) {
      expect(isPrivatePath(path)).toBe(true);
    }
  });

  it("points robots.txt at the sitemap and leaves public pages crawlable", () => {
    expect(robotsPolicy()).toEqual({
      rules: {
        userAgent: "*",
        allow: "/",
        disallow: "/api/",
      },
      sitemap: "https://berryfuse.com/sitemap.xml",
    });
  });

  it("gives each public page a unique title, description, canonical, and share tags", () => {
    const pages = Object.values(publicPages).map((page) => pageMetadata(page));
    const flavorPages = products.map((product) => flavorMetadata(product));
    const all = [...pages, ...flavorPages];
    const titles = all.map((metadata) => metadata.openGraph?.title);
    const descriptions = all.map((metadata) => metadata.description);
    expect(new Set(titles).size).toBe(all.length);
    expect(new Set(descriptions).size).toBe(all.length);

    for (const metadata of all) {
      expect(metadata.robots).toEqual({ index: true, follow: true });
      expect(metadata.alternates?.canonical).toMatch(/^https:\/\/berryfuse\.com(\/|$)/);
      expect(metadata.openGraph).toMatchObject({
        siteName: "Berry Fuse",
        type: "website",
        locale: "en_US",
      });
      expect(metadata.openGraph?.url).toBe(metadata.alternates?.canonical);
      expect(metadata.openGraph?.description).toBe(metadata.description);
      expect(metadata.twitter?.title).toBe(metadata.openGraph?.title);
      expect(metadata.twitter?.description).toBe(metadata.description);
      const card = metadata.twitter && "card" in metadata.twitter ? metadata.twitter.card : undefined;
      expect(card).toMatch(/^summary/);
      const text = `${metadata.openGraph?.title} ${metadata.description}`;
      expect(text).not.toContain("Vintage Orchard preview");
      expect(text).not.toContain("Preview only");
      expect(text.toLowerCase()).not.toMatch(/\b(price|calorie|nutrition|review)\b/);
    }
  });

  it("publishes the approved Our Story title, description, and canonical", () => {
    const story = pageMetadata(publicPages.story);
    expect(publicPages.story.absoluteTitle).toBe(true);
    expect(story.title).toEqual({ absolute: "Our Story | Berry Fuse™ Sparkling" });
    expect(story.description).toBe(
      "Meet the founder of Berry Fuse and discover the Middle Tennessee story behind our sparkling flavor pairings, real berry juice and commitment to simple ingredients.",
    );
    expect(story.alternates?.canonical).toBe("https://berryfuse.com/story");
    expect(story.openGraph?.url).toBe("https://berryfuse.com/story");
  });

  it("keeps the blanket noindex header off public routes", () => {
    const config = readFileSync(new URL("../../next.config.ts", import.meta.url), "utf8");
    expect(config).not.toContain('source: "/:path*"');
    expect(config).toContain('source: "/api/:path*"');
    expect(config).toContain('source: "/bag/:path*"');
    expect(config).toContain('source: "/review/:path*"');
    const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf8");
    expect(layout).not.toContain("index: false");
    expect(layout).toContain('metadataBase: new URL(siteUrl)');
  });
});
