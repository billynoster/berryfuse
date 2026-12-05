import { describe, expect, it } from "vitest";
import {
  addPack,
  addSingle,
  canCount,
  emptyCart,
  isEmpty,
  removeLine,
  replacePack,
  setQuantity,
} from "@/lib/cart";
import { slugs } from "@/lib/catalog";

const packSize = 6;
const each = {
  "blackberry-lime": 1,
  "strawberry-hibiscus": 1,
  "blueberry-lemon": 1,
  "raspberry-peach": 1,
  "cranberry-orange": 1,
  "black-cherry-raspberry": 1,
};
const mostlyBerry = { "blackberry-lime": 4, "blueberry-lemon": 2 };

describe("merging", () => {
  it("merges identical singles and keeps a different flavor separate", () => {
    let cart = addSingle(emptyCart(), "blackberry-lime", 1, slugs);
    cart = addSingle(cart, "blackberry-lime", 2, slugs);
    cart = addSingle(cart, "blueberry-lemon", 1, slugs);
    expect(cart.lines).toHaveLength(2);
    expect(cart.lines[0]).toMatchObject({ slug: "blackberry-lime", quantity: 3 });
    expect(canCount(cart)).toBe(4);
  });

  it("merges identical packs even when the count keys arrive in a different order", () => {
    const first = addPack(emptyCart(), { "blueberry-lemon": 2, "blackberry-lime": 4 }, 1, slugs, packSize);
    const merged = addPack(first, mostlyBerry, 2, slugs, packSize);
    expect(merged.lines).toHaveLength(1);
    expect(merged.lines[0]).toMatchObject({ kind: "pack", quantity: 3 });
  });

  it("keeps distinct mixes separate from each other and from singles", () => {
    let cart = addPack(emptyCart(), mostlyBerry, 1, slugs, packSize);
    cart = addPack(cart, each, 1, slugs, packSize);
    cart = addSingle(cart, "blackberry-lime", 1, slugs);
    expect(cart.lines).toHaveLength(3);
    expect(canCount(cart)).toBe(13);
  });
});

describe("edits", () => {
  it("changes quantity and removes a line at zero", () => {
    const cart = addSingle(emptyCart(), "raspberry-peach", 1, slugs);
    const id = cart.lines[0].id;
    const raised = setQuantity(cart, id, 4);
    expect(raised.lines[0].quantity).toBe(4);
    expect(isEmpty(setQuantity(raised, id, 0))).toBe(true);
  });

  it("replaces a pack and keeps its quantity", () => {
    const cart = addPack(emptyCart(), mostlyBerry, 2, slugs, packSize);
    const id = cart.lines[0].id;
    const result = replacePack(cart, id, each, slugs, packSize);
    expect(result.replaced).toBe(true);
    expect(result.cart.lines).toHaveLength(1);
    expect(result.cart.lines[0].id).not.toBe(id);
    expect(result.cart.lines[0].quantity).toBe(2);
  });

  it("merges a pack edit into a matching mix and drops the old line", () => {
    let cart = addPack(emptyCart(), mostlyBerry, 1, slugs, packSize);
    cart = addPack(cart, each, 2, slugs, packSize);
    const sourceId = cart.lines[0].id;
    const result = replacePack(cart, sourceId, each, slugs, packSize);
    expect(result.replaced).toBe(true);
    expect(result.cart.lines).toHaveLength(1);
    expect(result.cart.lines[0].quantity).toBe(3);
  });

  it("leaves the bag unchanged when an edit is not a full pack", () => {
    const cart = addPack(emptyCart(), each, 1, slugs, packSize);
    const result = replacePack(cart, cart.lines[0].id, { "blackberry-lime": 3 }, slugs, packSize);
    expect(result.replaced).toBe(false);
    expect(result.cart).toEqual(cart);
  });

  it("removes a chosen line", () => {
    let cart = addSingle(emptyCart(), "blackberry-lime", 1, slugs);
    cart = addSingle(cart, "cranberry-orange", 1, slugs);
    const next = removeLine(cart, cart.lines[0].id);
    expect(next.lines.map((line) => (line.kind === "single" ? line.slug : line.id))).toEqual([
      "cranberry-orange",
    ]);
  });
});

describe("empty bag", () => {
  it("starts empty and stays empty after the last can is removed", () => {
    expect(isEmpty(emptyCart())).toBe(true);
    expect(canCount(emptyCart())).toBe(0);
    const cart = addSingle(emptyCart(), "blackberry-lime", 1, slugs);
    const cleared = removeLine(cart, cart.lines[0].id);
    expect(isEmpty(cleared)).toBe(true);
    expect(canCount(cleared)).toBe(0);
  });
});
