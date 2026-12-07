/**
 * Retail funnel events. The site has no analytics provider yet, so events are only dispatched as a
 * `berryfuse:analytics` DOM event for a future provider to forward. Payloads are allowlisted:
 * never names, emails, business names, addresses, notes or free text.
 */
export const RETAIL_EVENTS = [
  "retailers_view",
  "retailers_cta_click",
  "retail_flavor_toggle",
  "retail_form_start",
  "retail_form_submit_success",
  "retail_form_submit_failure",
  "retail_sign_in_requested",
] as const;
export type RetailEventName = (typeof RETAIL_EVENTS)[number];

const ALLOWED_PROPS = {
  cta: ["become-partner", "explore-flavors", "sign-in", "share-interest", "home-block", "open-portal"],
  reason: ["validation", "network", "server", "rate-limited"],
  source: ["home", "retailers", "footer"],
} as const;
type AllowedProps = typeof ALLOWED_PROPS;
export type RetailEventProps = { [K in keyof AllowedProps]?: AllowedProps[K][number] } & { count?: number };

export function sanitizeRetailEvent(
  name: string,
  props: Record<string, unknown> = {},
): { name: RetailEventName; props: RetailEventProps } | null {
  if (!(RETAIL_EVENTS as readonly string[]).includes(name)) return null;
  const clean: Record<string, string | number> = {};
  for (const [key, allowed] of Object.entries(ALLOWED_PROPS) as [keyof AllowedProps, readonly string[]][]) {
    const value = props[key];
    if (typeof value === "string" && allowed.includes(value)) clean[key] = value;
  }
  if (typeof props.count === "number" && Number.isInteger(props.count) && props.count >= 0 && props.count <= 6)
    clean.count = props.count;
  return { name: name as RetailEventName, props: clean as RetailEventProps };
}

export function trackRetailEvent(name: RetailEventName, props: RetailEventProps = {}): void {
  if (typeof window === "undefined") return;
  const event = sanitizeRetailEvent(name, props);
  if (!event) return;
  window.dispatchEvent(new CustomEvent("berryfuse:analytics", { detail: event }));
}
