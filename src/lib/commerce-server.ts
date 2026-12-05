/**
 * Server-side commerce boundary for a later launch.
 * Do not import this into client components.
 *
 * The preview refuses every attempt to place an order. When ordering opens,
 * this function is the only place that may:
 * - discard any total calculated in the browser
 * - read current prices, inventory, tax, and shipping from the merchant system
 * - create a payment with the hosted provider using server-held credentials
 */
export function verifyAndCreatePayment(): { ok: false; reason: "Ordering opens soon" } {
  return { ok: false, reason: "Ordering opens soon" };
}
