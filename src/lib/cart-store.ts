import { type Cart, emptyCart } from "@/lib/cart";
import { packSize, slugs } from "@/lib/catalog";
import { CART_STORAGE_KEY, loadCart, saveCart } from "@/lib/storage";

export type CartSnapshot = {
  cart: Cart;
  source: "server" | "client";
};

const SERVER_SNAPSHOT: CartSnapshot = { cart: emptyCart(), source: "server" };

let clientSnapshot: CartSnapshot = { cart: emptyCart(), source: "client" };
let started = false;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function ensureClient() {
  if (started || typeof window === "undefined") return;
  started = true;
  clientSnapshot = {
    cart: loadCart(window.localStorage, slugs, packSize),
    source: "client",
  };
}

export function getCartSnapshot(): CartSnapshot {
  ensureClient();
  return clientSnapshot;
}

export function getServerCartSnapshot(): CartSnapshot {
  return SERVER_SNAPSHOT;
}

export function subscribeCart(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

export function updateCart(recipe: (cart: Cart) => Cart) {
  ensureClient();
  const next = recipe(clientSnapshot.cart);
  if (next === clientSnapshot.cart) return;
  clientSnapshot = { cart: next, source: "client" };
  if (typeof window !== "undefined") saveCart(window.localStorage, next);
  emit();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key && event.key !== CART_STORAGE_KEY) return;
    started = true;
    clientSnapshot = {
      cart: loadCart(window.localStorage, slugs, packSize),
      source: "client",
    };
    emit();
  });
}
