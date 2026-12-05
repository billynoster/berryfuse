import { normalizeCounts } from "@/lib/pack";

export const MAX_QUANTITY = 99;

export type SingleLine = {
  kind: "single";
  id: string;
  slug: string;
  quantity: number;
};

export type PackLine = {
  kind: "pack";
  id: string;
  counts: Record<string, number>;
  quantity: number;
};

export type CartLine = SingleLine | PackLine;

export type Cart = {
  lines: CartLine[];
};

export function emptyCart(): Cart {
  return { lines: [] };
}

export function isEmpty(cart: Cart): boolean {
  return cart.lines.length === 0;
}

export function packKey(counts: Record<string, number>): string {
  return Object.keys(counts)
    .filter((slug) => counts[slug] > 0)
    .sort()
    .map((slug) => `${slug}:${counts[slug]}`)
    .join("|");
}

export function singleLineId(slug: string): string {
  return `single:${slug}`;
}

export function packLineId(counts: Record<string, number>): string {
  return `pack:${packKey(counts)}`;
}

export function canCount(cart: Cart): number {
  return cart.lines.reduce((sum, line) => {
    if (line.kind === "single") return sum + line.quantity;
    const perPack = Object.values(line.counts).reduce((total, count) => total + count, 0);
    return sum + perPack * line.quantity;
  }, 0);
}

function clampQuantity(quantity: number): number {
  return Math.min(MAX_QUANTITY, quantity);
}

export function addSingle(
  cart: Cart,
  slug: string,
  quantity: number,
  slugs: readonly string[],
): Cart {
  if (!slugs.includes(slug) || !Number.isInteger(quantity) || quantity < 1) return cart;
  const id = singleLineId(slug);
  let found = false;
  const lines = cart.lines.map((line) => {
    if (line.id !== id || line.kind !== "single") return line;
    found = true;
    return { ...line, quantity: clampQuantity(line.quantity + quantity) };
  });
  if (!found) {
    lines.push({ kind: "single", id, slug, quantity: clampQuantity(quantity) });
  }
  return { lines };
}

export function addPack(
  cart: Cart,
  counts: Record<string, number>,
  quantity: number,
  slugs: readonly string[],
  packSize: number,
): Cart {
  const normalized = normalizeCounts(counts, slugs, packSize);
  if (!normalized || !Number.isInteger(quantity) || quantity < 1) return cart;
  const id = packLineId(normalized);
  let found = false;
  const lines = cart.lines.map((line) => {
    if (line.id !== id || line.kind !== "pack") return line;
    found = true;
    return { ...line, counts: normalized, quantity: clampQuantity(line.quantity + quantity) };
  });
  if (!found) {
    lines.push({
      kind: "pack",
      id,
      counts: normalized,
      quantity: clampQuantity(quantity),
    });
  }
  return { lines };
}

export function setQuantity(cart: Cart, id: string, quantity: number): Cart {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return { lines: cart.lines.filter((line) => line.id !== id) };
  }
  return {
    lines: cart.lines.map((line) =>
      line.id === id ? { ...line, quantity: clampQuantity(quantity) } : line,
    ),
  };
}

export function removeLine(cart: Cart, id: string): Cart {
  return { lines: cart.lines.filter((line) => line.id !== id) };
}

export function replacePack(
  cart: Cart,
  id: string,
  counts: Record<string, number>,
  slugs: readonly string[],
  packSize: number,
): { cart: Cart; replaced: boolean } {
  const line = cart.lines.find((item) => item.id === id);
  if (!line || line.kind !== "pack") return { cart, replaced: false };
  const normalized = normalizeCounts(counts, slugs, packSize);
  if (!normalized) return { cart, replaced: false };
  const without = removeLine(cart, id);
  return {
    cart: addPack(without, normalized, line.quantity, slugs, packSize),
    replaced: true,
  };
}
