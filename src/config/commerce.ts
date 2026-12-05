/**
 * Example merchant configuration for the Vintage Orchard preview.
 * Prices, sizes, inventory, and hosted price ids stay empty until they are real.
 * Do not put checkout secrets in this file. Payments are not enabled.
 *
 * Example once a price is approved (do not invent one here):
 * "blackberry-lime": { priceCents: null, size: null, inventory: null, priceId: null }
 * priceCents is an integer number of minor currency units.  null means unset.
 */
export type SkuConfig = {
  priceCents: number | null;
  size: string | null;
  inventory: number | null;
  priceId: string | null;
};

const unset: SkuConfig = {
  priceCents: null,
  size: null,
  inventory: null,
  priceId: null,
};

export const commerceConfig = {
  currency: "USD",
  /** Prototype sample size. Not a confirmed sellable pack. */
  packSize: 6,
  /** Hosted checkout provider id. Null until a provider is approved. */
  checkoutProvider: null as null | string,
  skus: {
    "blackberry-lime": { ...unset },
    "strawberry-hibiscus": { ...unset },
    "blueberry-lemon": { ...unset },
    "raspberry-peach": { ...unset },
    "cranberry-orange": { ...unset },
    "black-cherry-raspberry": { ...unset },
  } satisfies Record<string, SkuConfig>,
};

export const PRICING_COMING_SOON = "Pricing coming soon";
export const ORDERING_OPENS_SOON = "Ordering opens soon";
