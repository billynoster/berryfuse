import type { Cart, CartLine } from "@/lib/cart";
import { PRICING_COMING_SOON } from "@/config/commerce";

export type PriceRecord = {
  slug: string;
  priceCents: number | null;
};

export type Quote = {
  /** Browser math is never a charge. A server must price the order. */
  verified: false;
  currency: string;
  status: "empty" | "missing-prices" | "estimate";
  estimateCents: number | null;
  message: string;
};

function unitPrice(prices: Map<string, number | null>, slug: string): number | null {
  if (!prices.has(slug)) return null;
  const value = prices.get(slug);
  if (value == null || !Number.isInteger(value) || value < 0) return null;
  return value;
}

export function lineEstimateCents(line: CartLine, prices: Map<string, number | null>): number | null {
  if (line.kind === "single") {
    const price = unitPrice(prices, line.slug);
    if (price == null) return null;
    return price * line.quantity;
  }
  let perPack = 0;
  for (const [slug, count] of Object.entries(line.counts)) {
    const price = unitPrice(prices, slug);
    if (price == null) return null;
    perPack += price * count;
  }
  return perPack * line.quantity;
}

export function quoteCart(cart: Cart, products: readonly PriceRecord[], currency: string): Quote {
  if (cart.lines.length === 0) {
    return {
      verified: false,
      currency,
      status: "empty",
      estimateCents: null,
      message: "Your bag is empty.",
    };
  }

  const prices = new Map(products.map((product) => [product.slug, product.priceCents]));
  let total = 0;
  for (const line of cart.lines) {
    const cents = lineEstimateCents(line, prices);
    if (cents == null) {
      return {
        verified: false,
        currency,
        status: "missing-prices",
        estimateCents: null,
        message: PRICING_COMING_SOON,
      };
    }
    total += cents;
  }

  return {
    verified: false,
    currency,
    status: "estimate",
    estimateCents: total,
    message:
      "Preview estimate only. Price, tax, shipping, and payment are confirmed on the server before any order.",
  };
}

export function formatMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);
}
