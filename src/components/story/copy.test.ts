import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { storyCopy } from "@/components/story/copy";

const banned = [
  /USDA/i,
  /certified organic/i,
  /for purchase/i,
  /buy now/i,
  /in stock/i,
  /locally grown/i,
  /grown on our/i,
  /now available/i,
  /health benefit/i,
];

describe("Our Story copy", () => {
  it("keeps the approved headlines and brand statements", () => {
    expect(storyCopy.hero.lines).toEqual(["A simple idea.", "A whole lot of flavor."]);
    expect(storyCopy.founder.headline).toBe("Why I started Berry Fuse.");
    expect(storyCopy.principles.headline).toBe("Good things come together.");
    expect(storyCopy.principles.items).toHaveLength(6);
    expect(storyCopy.pairing.headline).toBe("The art of pairing.");
    expect(storyCopy.pairing.cta).toBe("Explore our flavors");
    expect(storyCopy.design.lines).toEqual(["A little nostalgia.", "A fresh perspective."]);
    expect(storyCopy.design.statement).toEqual(["Inspired by 1973.", "Created for today."]);
    expect(storyCopy.tennessee.lines).toEqual(["Born in Tennessee.", "Made with purpose."]);
    expect(storyCopy.closing.headline).toBe("Be part of our story.");
    expect(storyCopy.closing.statement).toBe("Where flavors fuse.");
    expect(storyCopy.closing.primary).toEqual({ label: "Build your six", href: "/build" });
    expect(storyCopy.closing.secondary).toEqual({ label: "Notify me at launch", href: "/#launch" });
    expect(storyCopy.founder.sign).toEqual(["Billy No", "Founder, Berry Fuse™", "Nashville, Tennessee"]);
  });

  it("stays inside the pre-launch claims", () => {
    const text = JSON.stringify(storyCopy);
    for (const pattern of banned) {
      expect(text).not.toMatch(pattern);
    }
  });

  it("revalidates the story document instead of caching it for a year", () => {
    const page = readFileSync(new URL("../../app/story/page.tsx", import.meta.url), "utf8");
    const config = readFileSync(new URL("../../../next.config.ts", import.meta.url), "utf8");
    expect(page).toContain("export const revalidate = 300");
    expect(config).toContain('source: "/story"');
    expect(config).toContain("s-maxage=300");
    expect(config).not.toContain("s-maxage=31536000");
  });
});
