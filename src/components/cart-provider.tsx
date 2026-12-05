"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import {
  addPack as addPackToCart,
  addSingle as addSingleToCart,
  canCount as countCans,
  replacePack as replacePackInCart,
  setQuantity as setLineQuantity,
  type Cart,
  type CartLine,
} from "@/lib/cart";
import { getCartSnapshot, getServerCartSnapshot, subscribeCart, updateCart } from "@/lib/cart-store";
import { packSize, productName, slugs } from "@/lib/catalog";

type CartContextValue = {
  cart: Cart;
  source: "server" | "client";
  canCount: number;
  bagOpen: boolean;
  announcement: string;
  bagButtonRef: RefObject<HTMLButtonElement | null>;
  openBag: () => void;
  closeBag: () => void;
  addSingle: (slug: string, quantity: number) => void;
  addPack: (counts: Record<string, number>, quantity?: number) => void;
  replacePack: (id: string, counts: Record<string, number>) => boolean;
  setQuantity: (id: string, quantity: number) => void;
  remove: (id: string) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

export function useCart(): CartContextValue {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used within CartProvider");
  return value;
}

function lineLabel(line: CartLine): string {
  if (line.kind === "single") return productName(line.slug);
  return "Six-can pack";
}

function restoreBagFocus(
  returnFocusRef: RefObject<HTMLElement | null>,
  bagButtonRef: RefObject<HTMLButtonElement | null>,
) {
  const target = returnFocusRef.current;
  if (target && document.contains(target) && !target.hasAttribute("disabled")) {
    target.focus();
    return;
  }
  bagButtonRef.current?.focus();
}

export function CartProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const snapshot = useSyncExternalStore(subscribeCart, getCartSnapshot, getServerCartSnapshot);
  const [bagPath, setBagPath] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const bagButtonRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const announceTimer = useRef<number | null>(null);

  if (bagPath && bagPath !== pathname) {
    setBagPath(null);
  }

  const bagOpen = bagPath === pathname;

  useEffect(() => {
    return () => {
      if (announceTimer.current) window.clearTimeout(announceTimer.current);
    };
  }, []);

  const announce = useCallback((text: string) => {
    if (announceTimer.current) window.clearTimeout(announceTimer.current);
    setAnnouncement("");
    announceTimer.current = window.setTimeout(() => setAnnouncement(text), 40);
  }, []);

  const closeBag = useCallback(() => {
    setBagPath(null);
    window.setTimeout(() => restoreBagFocus(returnFocusRef, bagButtonRef), 0);
  }, []);

  const openBag = useCallback(() => {
    const active = document.activeElement;
    returnFocusRef.current = active instanceof HTMLElement ? active : bagButtonRef.current;
    setBagPath(pathname);
  }, [pathname]);

  const addSingle = useCallback(
    (slug: string, quantity: number) => {
      updateCart((current) => addSingleToCart(current, slug, quantity, slugs));
      const name = productName(slug);
      announce(quantity === 1 ? `Added ${name} to your bag.` : `Added ${quantity} ${name} to your bag.`);
      openBag();
    },
    [announce, openBag],
  );

  const addPack = useCallback(
    (counts: Record<string, number>, quantity = 1) => {
      updateCart((current) => addPackToCart(current, counts, quantity, slugs, packSize));
      announce(quantity === 1 ? "Added a six-can pack to your bag." : `Added ${quantity} six-can packs to your bag.`);
      openBag();
    },
    [announce, openBag],
  );

  const replacePack = useCallback(
    (id: string, counts: Record<string, number>) => {
      let replaced = false;
      updateCart((current) => {
        const result = replacePackInCart(current, id, counts, slugs, packSize);
        replaced = result.replaced;
        return result.cart;
      });
      if (replaced) announce("Updated your six-can pack.");
      return replaced;
    },
    [announce],
  );

  const setQuantity = useCallback(
    (id: string, quantity: number) => {
      const line = snapshot.cart.lines.find((item) => item.id === id);
      updateCart((current) => setLineQuantity(current, id, quantity));
      if (!line) return;
      announce(quantity < 1 ? `Removed ${lineLabel(line)} from your bag.` : `${lineLabel(line)} quantity ${quantity}.`);
    },
    [announce, snapshot.cart.lines],
  );

  const remove = useCallback(
    (id: string) => {
      const line = snapshot.cart.lines.find((item) => item.id === id);
      updateCart((current) => setLineQuantity(current, id, 0));
      if (line) announce(`Removed ${lineLabel(line)} from your bag.`);
    },
    [announce, snapshot.cart.lines],
  );

  const value: CartContextValue = {
    cart: snapshot.cart,
    source: snapshot.source,
    canCount: countCans(snapshot.cart),
    bagOpen,
    announcement,
    bagButtonRef,
    openBag,
    closeBag,
    addSingle,
    addPack,
    replacePack,
    setQuantity,
    remove,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function CartAnnouncer() {
  const { announcement } = useCart();
  return (
    <p className="sr-only" aria-live="polite" aria-atomic="true">
      {announcement}
    </p>
  );
}

export function SiteFrame({ children }: { children: ReactNode }) {
  const { bagOpen } = useCart();

  useEffect(() => {
    if (!bagOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [bagOpen]);

  return (
    <div id="site" inert={bagOpen ? true : undefined}>
      {children}
    </div>
  );
}
