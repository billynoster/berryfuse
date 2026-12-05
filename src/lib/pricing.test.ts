import { describe, expect, it } from "vitest";
import { products } from "@/lib/catalog";
import { addPack, addSingle, emptyCart } from "@/lib/cart";
import { beginCheckout } from "@/lib/commerce";
import { verifyAndCreatePayment } from "@/lib/commerce-server";
import { PRICING_COMING_SOON } from "@/config/commerce";
import { formatMoney, quoteCart } from "@/lib/pricing";

const slugs = products.map((product) => product.slug);
const priced = products.map((product, index) => ({
  slug: product.slug,
  priceCents: (index + 1) * 100,
}));

describe("missing prices", () => {
  it("hides totals when catalog prices are unset", () => {
    expect(products.every((product) => product.priceCents == null)).toBe(true);
    const cart = addSingle(emptyCart(), "black-cherry-raspberry", 2, slugs);
    const quote = quoteCart(cart, products, "USD");
    expect(quote.verified).toBe(false);
    expect(quote.status).toBe("missing-prices");
    expect(quote.estimateCents).toBeNull();
    expect(quote.message).toBe(PRICING_COMING_SOON);
  });

  it("hides totals when any can in the bag has no price", () => {
    const partial = priced.map((product, index) =>
      index === 2 ? { ...product, priceCents: null } : product,
    );
    let cart = addSingle(emptyCart(), "blackberry-lime", 1, slugs);
    cart = addSingle(cart, "blueberry-lemon", 1, slugs);
    const quote = quoteCart(cart, partial, "USD");
    expect(quote.status).toBe("missing-prices");
    expect(quote.estimateCents).toBeNull();
    expect(quote.verified).toBe(false);
  });

  it("returns an unverified estimate only when every can has a price", () => {
    let cart = addSingle(emptyCart(), "blackberry-lime", 3, slugs);
    cart = addPack(
      cart,
      { "blackberry-lime": 2, "strawberry-hibiscus": 4 },
      2,
      slugs,
      6,
    );
    const quote = quoteCart(cart, priced, "USD");
    expect(quote.status).toBe("estimate");
    expect(quote.verified).toBe(false);
    expect(quote.estimateCents).toBe(3 * 100 + 2 * (2 * 100 + 4 * 200));
    expect(quote.message).toContain("Preview estimate");
    expect(formatMoney(quote.estimateCents ?? 0, "USD")).toBe("$23.00");
  });
});

describe("empty bag", () => {
  it("does not invent a zero total", () => {
    const quote = quoteCart(emptyCart(), priced, "USD");
    expect(quote.status).toBe("empty");
    expect(quote.estimateCents).toBeNull();
    expect(quote.verified).toBe(false);
  });
});

describe("ordering", () => {
  it("refuses checkout in the browser and on the server", () => {
    expect(beginCheckout()).toEqual({ ok: false, reason: "Ordering opens soon" });
    expect(verifyAndCreatePayment()).toEqual({ ok: false, reason: "Ordering opens soon" });
  });
});
