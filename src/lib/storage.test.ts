import { describe, expect, it } from "vitest";
import { addPack, addSingle, emptyCart, singleLineId } from "@/lib/cart";
import { slugs } from "@/lib/catalog";
import { loadCart, parseCart, saveCart, type KeyValueStore } from "@/lib/storage";

const packSize = 6;

function memoryStore(initial?: string): KeyValueStore & { raw: string | null } {
  const store = { raw: initial ?? null };
  return {
    get raw() {
      return store.raw;
    },
    set raw(value: string | null) {
      store.raw = value;
    },
    getItem() {
      return store.raw;
    },
    setItem(_key: string, value: string) {
      store.raw = value;
    },
  };
}

describe("reload", () => {
  it("saves a mixed bag and reads it back from a fresh store", () => {
    let cart = addSingle(emptyCart(), "strawberry-hibiscus", 2, slugs);
    cart = addPack(
      cart,
      {
        "blackberry-lime": 2,
        "blueberry-lemon": 1,
        "raspberry-peach": 1,
        "cranberry-orange": 1,
        "black-cherry-raspberry": 1,
      },
      1,
      slugs,
      packSize,
    );
    const source = memoryStore();
    saveCart(source, cart);
    const copy = memoryStore(source.raw ?? undefined);
    expect(loadCart(copy, slugs, packSize)).toEqual(cart);
    expect(JSON.parse(source.raw ?? "{}").version).toBe(1);
  });
});

describe("invalid storage", () => {
  it("drops corrupt, unknown, and incomplete records", () => {
    expect(parseCart("not json", slugs, packSize)).toEqual(emptyCart());
    expect(parseCart("null", slugs, packSize)).toEqual(emptyCart());
    expect(parseCart("[]", slugs, packSize)).toEqual(emptyCart());
    expect(parseCart(JSON.stringify({ version: 2, lines: [] }), slugs, packSize)).toEqual(emptyCart());
    expect(parseCart(JSON.stringify({ version: 1, lines: "nope" }), slugs, packSize)).toEqual(emptyCart());
  });

  it("keeps a valid line when a sibling line is unsafe", () => {
    const raw = JSON.stringify({
      version: 1,
      lines: [
        { kind: "single", slug: "blackberry-lime", quantity: 2 },
        { kind: "single", slug: "not-a-flavor", quantity: 4 },
        { kind: "single", slug: "blueberry-lemon", quantity: -1 },
        { kind: "single", slug: "raspberry-peach", quantity: 1.5 },
        { kind: "single", slug: "cranberry-orange", quantity: "2" },
        { kind: "pack", counts: { "blackberry-lime": 5 }, quantity: 1 },
        { kind: "pack", counts: { "nope": 6 }, quantity: 1 },
        { kind: "single", slug: "gold", quantity: 1 },
      ],
    });
    const cart = parseCart(raw, slugs, packSize);
    expect(cart.lines).toEqual([
      { kind: "single", id: singleLineId("blackberry-lime"), slug: "blackberry-lime", quantity: 2 },
    ]);
  });

  it("merges duplicate stored lines and survives a store that throws", () => {
    const raw = JSON.stringify({
      version: 1,
      lines: [
        { kind: "single", slug: "blackberry-lime", quantity: 1 },
        { kind: "single", slug: "blackberry-lime", quantity: 2 },
      ],
    });
    expect(parseCart(raw, slugs, packSize).lines[0].quantity).toBe(3);
    const broken: KeyValueStore = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(loadCart(broken, slugs, packSize)).toEqual(emptyCart());
    expect(() => saveCart(broken, emptyCart())).not.toThrow();
  });
});
