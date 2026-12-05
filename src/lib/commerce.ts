import type { Cart } from "@/lib/cart";
import { quoteCart, type PriceRecord, type Quote } from "@/lib/pricing";

/**
 * Local preview adapter. Hosted checkout stays closed.
 *
 * A future server adapter must ignore totals sent by the browser. It reloads
 * prices and inventory, calculates tax and shipping, and creates the payment
 * with credentials that never reach the client. This preview does none of that
 * and collects no payment or personal data.
 */
export const commerceAdapter = {
  provider: null as null | string,
  checkoutEnabled: false as const,
  quote(cart: Cart, products: readonly PriceRecord[], currency: string): Quote {
    return quoteCart(cart, products, currency);
  },
};

export function beginCheckout(): { ok: false; reason: "Ordering opens soon" } {
  return { ok: false, reason: "Ordering opens soon" };
}
