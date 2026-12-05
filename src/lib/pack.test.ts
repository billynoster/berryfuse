import { describe, expect, it } from "vitest";
import { slugs } from "@/lib/catalog";
import { addPack, emptyCart } from "@/lib/cart";
import {
  decrement,
  draftTotal,
  emptyDraft,
  increment,
  isExact,
  oneOfEach,
  remainingSlots,
} from "@/lib/pack";

const packSize = 6;

describe("pack limits", () => {
  it("lists six flavors in reference order", () => {
    expect(slugs).toEqual([
      "blackberry-lime",
      "strawberry-hibiscus",
      "blueberry-lemon",
      "raspberry-peach",
      "cranberry-orange",
      "black-cherry-raspberry",
    ]);
  });

  it("allows repeats and stops at exactly six", () => {
    let draft = emptyDraft(slugs);
    for (let count = 0; count < 8; count += 1) {
      draft = increment(draft, "blackberry-lime", packSize);
    }
    expect(draft["blackberry-lime"]).toBe(6);
    expect(draftTotal(draft)).toBe(6);
    expect(remainingSlots(draft, packSize)).toBe(0);
    expect(isExact(draft, packSize)).toBe(true);
    expect(increment(draft, "blueberry-lemon", packSize)).toBe(draft);
  });

  it("does not decrement below zero", () => {
    const draft = emptyDraft(slugs);
    expect(decrement(draft, "blackberry-lime")).toBe(draft);
    const one = increment(draft, "blackberry-lime", packSize);
    expect(decrement(one, "blackberry-lime")["blackberry-lime"]).toBe(0);
  });

  it("fills one of each when the lineup matches the pack", () => {
    const draft = oneOfEach(slugs, packSize);
    expect(draftTotal(draft)).toBe(6);
    expect(Object.values(draft).every((count) => count === 1)).toBe(true);
    expect(isExact(draft, packSize)).toBe(true);
  });

  it("stops one of each at the pack size", () => {
    const draft = oneOfEach(slugs, 4);
    expect(draftTotal(draft)).toBe(4);
    expect(draft["blackberry-lime"]).toBe(1);
    expect(draft["raspberry-peach"]).toBe(1);
    expect(draft["cranberry-orange"]).toBe(0);
  });

  it("rejects a pack that is not exactly full", () => {
    const partial = { "blackberry-lime": 5 };
    const overflow = { "blackberry-lime": 7 };
    expect(addPack(emptyCart(), partial, 1, slugs, packSize).lines).toHaveLength(0);
    expect(addPack(emptyCart(), overflow, 1, slugs, packSize).lines).toHaveLength(0);
    const full = addPack(emptyCart(), { "blackberry-lime": 6 }, 1, slugs, packSize);
    expect(full.lines).toHaveLength(1);
  });
});
