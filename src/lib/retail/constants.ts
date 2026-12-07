import { products } from "@/lib/catalog";

/** Canonical flavor IDs. Shared with the consumer catalog but stored separately from consumer picks. */
export const FLAVOR_IDS = products.map((product) => product.slug);

export type Option<T extends string = string> = { id: T; label: string };

export const BUSINESS_TYPES = [
  { id: "grocery", label: "Grocery" },
  { id: "convenience", label: "Convenience store" },
  { id: "cafe", label: "Café" },
  { id: "restaurant-deli", label: "Restaurant or deli" },
  { id: "specialty-market", label: "Specialty market" },
  { id: "farm-market", label: "Farm market" },
  { id: "hospitality", label: "Hotel or hospitality" },
  { id: "wellness", label: "Wellness" },
  { id: "distributor", label: "Distributor" },
  { id: "other", label: "Other" },
] as const satisfies readonly Option[];
export type BusinessType = (typeof BUSINESS_TYPES)[number]["id"];

export const US_STATES = [
  { id: "AL", label: "Alabama" },
  { id: "AK", label: "Alaska" },
  { id: "AZ", label: "Arizona" },
  { id: "AR", label: "Arkansas" },
  { id: "CA", label: "California" },
  { id: "CO", label: "Colorado" },
  { id: "CT", label: "Connecticut" },
  { id: "DE", label: "Delaware" },
  { id: "DC", label: "District of Columbia" },
  { id: "FL", label: "Florida" },
  { id: "GA", label: "Georgia" },
  { id: "HI", label: "Hawaii" },
  { id: "ID", label: "Idaho" },
  { id: "IL", label: "Illinois" },
  { id: "IN", label: "Indiana" },
  { id: "IA", label: "Iowa" },
  { id: "KS", label: "Kansas" },
  { id: "KY", label: "Kentucky" },
  { id: "LA", label: "Louisiana" },
  { id: "ME", label: "Maine" },
  { id: "MD", label: "Maryland" },
  { id: "MA", label: "Massachusetts" },
  { id: "MI", label: "Michigan" },
  { id: "MN", label: "Minnesota" },
  { id: "MS", label: "Mississippi" },
  { id: "MO", label: "Missouri" },
  { id: "MT", label: "Montana" },
  { id: "NE", label: "Nebraska" },
  { id: "NV", label: "Nevada" },
  { id: "NH", label: "New Hampshire" },
  { id: "NJ", label: "New Jersey" },
  { id: "NM", label: "New Mexico" },
  { id: "NY", label: "New York" },
  { id: "NC", label: "North Carolina" },
  { id: "ND", label: "North Dakota" },
  { id: "OH", label: "Ohio" },
  { id: "OK", label: "Oklahoma" },
  { id: "OR", label: "Oregon" },
  { id: "PA", label: "Pennsylvania" },
  { id: "RI", label: "Rhode Island" },
  { id: "SC", label: "South Carolina" },
  { id: "SD", label: "South Dakota" },
  { id: "TN", label: "Tennessee" },
  { id: "TX", label: "Texas" },
  { id: "UT", label: "Utah" },
  { id: "VT", label: "Vermont" },
  { id: "VA", label: "Virginia" },
  { id: "WA", label: "Washington" },
  { id: "WV", label: "West Virginia" },
  { id: "WI", label: "Wisconsin" },
  { id: "WY", label: "Wyoming" },
] as const satisfies readonly Option[];
export type UsState = (typeof US_STATES)[number]["id"];

export const LOCATION_COUNTS = [
  { id: "1", label: "1" },
  { id: "2-5", label: "2–5" },
  { id: "6-10", label: "6–10" },
  { id: "11-25", label: "11–25" },
  { id: "26+", label: "26+" },
] as const satisfies readonly Option[];
export type LocationCount = (typeof LOCATION_COUNTS)[number]["id"];

/** Nonbinding potential opening quantity in cans, across all locations. */
export const OPENING_QUANTITIES = [
  { id: "under-24", label: "Under 24 cans" },
  { id: "24-47", label: "24–47 cans" },
  { id: "48-95", label: "48–95 cans" },
  { id: "96-239", label: "96–239 cans" },
  { id: "240-499", label: "240–499 cans" },
  { id: "500+", label: "500+ cans (open-ended)" },
  { id: "unsure", label: "Not sure yet" },
] as const satisfies readonly Option[];
export type OpeningQuantity = (typeof OPENING_QUANTITIES)[number]["id"];

export const SAMPLE_INTEREST = [
  { id: "yes", label: "Yes" },
  { id: "no", label: "No" },
  { id: "maybe-later", label: "Maybe later" },
] as const satisfies readonly Option[];
export type SampleInterest = (typeof SAMPLE_INTEREST)[number]["id"];

export const REFERRALS = [
  { id: "instagram", label: "Instagram" },
  { id: "facebook", label: "Facebook" },
  { id: "x", label: "X" },
  { id: "tiktok", label: "TikTok" },
  { id: "google", label: "Google" },
  { id: "friend", label: "A friend" },
  { id: "local-event", label: "A local event" },
  { id: "representative", label: "A Berry Fuse representative" },
  { id: "other", label: "Other" },
] as const satisfies readonly Option[];
export type Referral = (typeof REFERRALS)[number]["id"];

export const LEAD_STAGES = [
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "qualified", label: "Qualified" },
  { id: "on-hold", label: "On hold" },
  { id: "declined", label: "Declined" },
  { id: "approved", label: "Approved" },
] as const satisfies readonly Option[];
export type LeadStage = (typeof LEAD_STAGES)[number]["id"];

export const SAMPLE_STATUSES = [
  { id: "requested", label: "Requested" },
  { id: "reviewing", label: "Reviewing" },
  { id: "waitlisted", label: "Waitlisted" },
  { id: "approved", label: "Approved" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
  { id: "declined", label: "Declined" },
  { id: "cancelled", label: "Cancelled" },
] as const satisfies readonly Option[];
export type SampleStatus = (typeof SAMPLE_STATUSES)[number]["id"];

/** Admin transitions. "shipped" also covers a local hand-off (see `handoff`). */
export const SAMPLE_TRANSITIONS: Record<SampleStatus, readonly SampleStatus[]> = {
  requested: ["reviewing", "waitlisted", "approved", "declined", "cancelled"],
  reviewing: ["waitlisted", "approved", "declined", "cancelled"],
  waitlisted: ["reviewing", "approved", "declined", "cancelled"],
  approved: ["shipped", "waitlisted", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  declined: [],
  cancelled: [],
};

/** Partners may cancel only before fulfillment starts. */
export const PARTNER_CANCELLABLE: readonly SampleStatus[] = ["requested", "reviewing", "waitlisted"];
export const OPEN_SAMPLE_STATUSES: readonly SampleStatus[] = [
  "requested",
  "reviewing",
  "waitlisted",
  "approved",
  "shipped",
];

/** Status changes that are meaningful enough to email the partner about. */
export const NOTIFY_SAMPLE_STATUSES: readonly SampleStatus[] = [
  "approved",
  "waitlisted",
  "shipped",
  "delivered",
  "declined",
];

export const SUPPORT_STATUSES = [
  { id: "open", label: "Open" },
  { id: "in-progress", label: "In progress" },
  { id: "closed", label: "Closed" },
] as const satisfies readonly Option[];
export type SupportStatus = (typeof SUPPORT_STATUSES)[number]["id"];

export const RESOURCE_KINDS = [
  { id: "product-imagery", label: "Product imagery" },
  { id: "logo", label: "Logo" },
  { id: "merchandising", label: "Merchandising material" },
  { id: "other", label: "Other" },
] as const satisfies readonly Option[];
export type ResourceKind = (typeof RESOURCE_KINDS)[number]["id"];

export const CONTENT_STATUSES = ["draft", "published", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export type BusinessStatus = "active" | "suspended" | "archived";
export type MembershipStatus = "active" | "suspended";
export type MembershipRole = "owner" | "staff";

export const INVITATION_TTL_HOURS = 72;
export const SIGN_IN_LINK_TTL_MINUTES = 30;
export const SESSION_TTL_MS = 5 * 24 * 60 * 60 * 1000;

/** Versioned copy so consent evidence records exactly what the person saw. */
export const CONTACT_CONSENT_COPY = "By submitting, you agree that Berry Fuse may contact you about this inquiry.";
export const MARKETING_CONSENT_COPY = "I'd also like Berry Fuse news and launch updates.";
export const CONSENT_COPY_VERSION = "retail-inquiry-2026-12-v1";

export const LIMITS = {
  short: 120,
  name: 80,
  email: 254,
  phone: 32,
  url: 300,
  street: 160,
  city: 80,
  notes: 2000,
  subject: 160,
  body: 5000,
  title: 160,
  announcement: 10000,
  requestBytes: 32 * 1024,
} as const;

export function labelFor<T extends string>(options: readonly Option<T>[], id: string | null | undefined): string {
  if (!id) return "—";
  return options.find((option) => option.id === id)?.label ?? id;
}

export function ids<T extends string>(options: readonly Option<T>[]): readonly T[] {
  return options.map((option) => option.id);
}
