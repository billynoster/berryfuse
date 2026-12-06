import { describe, expect, it } from "vitest";
import { slugs } from "@/lib/catalog";
import { formatMix, mixUrl, parseMix, shareCells, shareMessage } from "@/lib/pick-share";

describe("mix links", () => {
  it("reads flavor numbers in catalog order and ignores an invalid mix", () => {
    expect(parseMix("1,2,2")).toEqual(["blackberry-lime", "strawberry-hibiscus", "strawberry-hibiscus"]);
    expect(parseMix("6")).toEqual(["black-cherry-raspberry"]);
    expect(parseMix("1,2,3,4,5,6")).toHaveLength(6);
    expect(parseMix("")).toBeNull();
    expect(parseMix("0")).toBeNull();
    expect(parseMix("7")).toBeNull();
    expect(parseMix("1,2,3,4,5,6,1")).toBeNull();
    expect(parseMix("nope")).toBeNull();
    expect(parseMix("1,x")).toBeNull();
    expect(formatMix(["blackberry-lime", "strawberry-hibiscus", "strawberry-hibiscus"])).toBe("1,2,2");
    expect(mixUrl(["raspberry-peach"])).toBe("https://www.berryfuse.com/build?mix=4");
    expect(slugs).toHaveLength(6);
  });

  it("puts the personal link after the share text and keeps every selected can", () => {
    const url = "https://www.berryfuse.com/build?mix=1,2,2";
    const message = shareMessage(url);
    expect(message).toContain("I've picked my Berry Fuse favorites!");
    expect(message).toContain("#BerryFuse #DrinkBerryFuse");
    expect(message.endsWith(url)).toBe(true);
    expect(message).not.toContain("@");

    const box = { x: 0, y: 0, width: 300, height: 200 };
    expect(shareCells(1, box)).toHaveLength(1);
    expect(shareCells(2, box)).toHaveLength(2);
    expect(shareCells(3, box)).toHaveLength(3);
    expect(shareCells(4, box)).toHaveLength(4);
    expect(shareCells(6, box)).toHaveLength(6);
    const five = shareCells(5, box);
    expect(five).toHaveLength(5);
    expect(five[0]?.y).toBe(0);
    expect(five[2]?.x).toBeGreaterThan(five[1]?.x ?? 0);
    expect(five[3]?.y).toBe(100);
    const pairMid = ((five[3]?.x ?? 0) + (five[4]?.x ?? 0) + (five[4]?.width ?? 0)) / 2;
    expect(pairMid).toBe(150);
  });
});
