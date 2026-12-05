import { addPack, addSingle, type Cart, emptyCart, type PackLine } from "@/lib/cart";

export const CART_STORAGE_KEY = "berry-fuse-cart-v1";

export type KeyValueStore = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

export function serializeCart(cart: Cart): string {
  return JSON.stringify({ version: 1, lines: cart.lines });
}

export function parseCart(raw: string | null, slugs: readonly string[], packSize: number): Cart {
  if (!raw) return emptyCart();
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return emptyCart();
  }
  if (!data || typeof data !== "object") return emptyCart();
  const record = data as { version?: unknown; lines?: unknown };
  if (record.version !== 1 || !Array.isArray(record.lines)) return emptyCart();

  let cart = emptyCart();
  for (const line of record.lines) {
    cart = acceptStoredLine(cart, line, slugs, packSize);
  }
  return cart;
}

function acceptStoredLine(cart: Cart, line: unknown, slugs: readonly string[], packSize: number): Cart {
  if (!line || typeof line !== "object") return cart;
  const record = line as { kind?: unknown; quantity?: unknown; slug?: unknown; counts?: unknown };
  if (record.kind === "single" && typeof record.slug === "string") {
    return addSingle(cart, record.slug, record.quantity as number, slugs);
  }
  if (record.kind === "pack" && record.counts && typeof record.counts === "object" && !Array.isArray(record.counts)) {
    return addPack(cart, record.counts as PackLine["counts"], record.quantity as number, slugs, packSize);
  }
  return cart;
}

export function loadCart(store: KeyValueStore, slugs: readonly string[], packSize: number): Cart {
  try {
    return parseCart(store.getItem(CART_STORAGE_KEY), slugs, packSize);
  } catch {
    return emptyCart();
  }
}

export function saveCart(store: KeyValueStore, cart: Cart): void {
  try {
    store.setItem(CART_STORAGE_KEY, serializeCart(cart));
  } catch {
    // The preview bag remains in memory when storage is unavailable.
  }
}
