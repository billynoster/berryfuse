import { validateLaunchEmail } from "@/lib/launch-signup";
import {
  BUSINESS_TYPES,
  FLAVOR_IDS,
  ids,
  LIMITS,
  LOCATION_COUNTS,
  OPENING_QUANTITIES,
  REFERRALS,
  SAMPLE_INTEREST,
  US_STATES,
  type BusinessType,
  type LocationCount,
  type OpeningQuantity,
  type Referral,
  type SampleInterest,
  type UsState,
} from "@/lib/retail/constants";
import type { InquiryFields } from "@/lib/retail/types";

export type FieldErrors = Record<string, string>;
export type Validated<T> = { ok: true; value: T } | { ok: false; errors: FieldErrors };

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Rejects payloads with keys outside the allowlist. */
export function unknownKeys(body: Record<string, unknown>, allowed: readonly string[]): string[] {
  return Object.keys(body).filter((key) => !allowed.includes(key));
}

/** Plain text only: trims, drops control characters, optionally keeps line breaks. */
export function cleanText(value: unknown, { multiline = false } = {}): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return null;
  const pattern = multiline ? /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g;
  const cleaned = value
    .replace(/\r\n?/g, "\n")
    .replace(pattern, multiline ? "" : " ")
    .trim();
  return cleaned ? cleaned : null;
}

export class FieldReader {
  readonly errors: FieldErrors = {};
  constructor(private readonly body: Record<string, unknown>) {}

  has(key: string): boolean {
    const raw = this.body[key];
    return raw !== undefined && raw !== null && raw !== "";
  }

  text(key: string, label: string, max: number, { required = false, multiline = false } = {}): string | null {
    const raw = this.body[key];
    if (raw !== undefined && raw !== null && typeof raw !== "string") {
      this.errors[key] = `Enter ${label}.`;
      return null;
    }
    const value = cleanText(raw, { multiline });
    if (!value) {
      if (required) this.errors[key] = `Enter ${label}.`;
      return null;
    }
    if (value.length > max) {
      this.errors[key] = `Keep ${label} under ${max} characters.`;
      return null;
    }
    return value;
  }

  choice<T extends string>(key: string, label: string, allowed: readonly T[], { required = false } = {}): T | null {
    const raw = this.body[key];
    if (raw === undefined || raw === null || raw === "") {
      if (required) this.errors[key] = `Choose ${label}.`;
      return null;
    }
    if (typeof raw !== "string" || !allowed.includes(raw as T)) {
      this.errors[key] = `Choose ${label}.`;
      return null;
    }
    return raw as T;
  }

  email(
    key: string,
    { required = true, label = "an email address" } = {},
  ): { email: string; normalized: string } | null {
    const raw = this.body[key];
    if (raw === undefined || raw === null || raw === "") {
      if (required) this.errors[key] = `Enter ${label}.`;
      return null;
    }
    const result = validateLaunchEmail(raw);
    if (!result.ok) {
      this.errors[key] = "Enter a valid email address.";
      return null;
    }
    return { email: (raw as string).trim(), normalized: result.email };
  }

  zip(key: string, { required = true } = {}): string | null {
    const raw = this.body[key];
    if (raw === undefined || raw === null || raw === "") {
      if (required) this.errors[key] = "Enter a ZIP code.";
      return null;
    }
    if (typeof raw !== "string" || !/^\d{5}(-\d{4})?$/.test(raw.trim())) {
      this.errors[key] = "Enter a 5-digit ZIP code or ZIP+4.";
      return null;
    }
    return raw.trim();
  }

  phone(key: string): string | null {
    const value = this.text(key, "a phone number", LIMITS.phone);
    if (!value) return null;
    const digits = value.replace(/\D/g, "");
    if (!/^[+\d\s().-]+$/.test(value) || digits.length < 7 || digits.length > 15) {
      this.errors[key] = "Enter a valid phone number.";
      return null;
    }
    return value;
  }

  url(key: string): string | null {
    const value = this.text(key, "a website", LIMITS.url);
    if (!value) return null;
    const candidate = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
    try {
      const url = new URL(candidate);
      if (
        (url.protocol !== "https:" && url.protocol !== "http:") ||
        !url.hostname.includes(".") ||
        url.username ||
        url.password
      ) {
        throw new Error("bad url");
      }
      return url.toString();
    } catch {
      this.errors[key] = "Enter a website starting with http:// or https://.";
      return null;
    }
  }

  flavors(key: string): string[] {
    const raw = this.body[key];
    if (raw === undefined || raw === null) return [];
    if (
      !Array.isArray(raw) ||
      raw.length > FLAVOR_IDS.length ||
      !raw.every((item) => typeof item === "string" && FLAVOR_IDS.includes(item))
    ) {
      this.errors[key] = "Choose flavors from the list.";
      return [];
    }
    return FLAVOR_IDS.filter((id) => raw.includes(id));
  }

  boolean(key: string, { required = false } = {}): boolean {
    const raw = this.body[key];
    if (raw === undefined && !required) return false;
    if (typeof raw !== "boolean") {
      this.errors[key] = "Choose yes or no.";
      return false;
    }
    return raw;
  }

  ok(): boolean {
    return Object.keys(this.errors).length === 0;
  }
}

export const INQUIRY_KEYS = [
  "idempotencyKey",
  "businessName",
  "firstName",
  "lastName",
  "email",
  "businessType",
  "businessTypeOther",
  "city",
  "state",
  "zip",
  "phone",
  "title",
  "website",
  "street",
  "locationCount",
  "flavorIds",
  "openingQuantity",
  "sampleInterest",
  "referral",
  "notes",
  "marketingOptIn",
  "contactConsentShown",
  "companyFax",
  "elapsedMs",
] as const;

export type ValidInquiry = {
  idempotencyKey: string;
  fields: InquiryFields;
  emailNormalized: string;
  marketingOptIn: boolean;
  /** Honeypot filled or the form was submitted implausibly fast. */
  suspicious: boolean;
};

export function isIdempotencyKey(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f-]{16,80}$/i.test(value);
}

export function validateInquiry(body: unknown): Validated<ValidInquiry> {
  if (!isRecord(body)) return { ok: false, errors: { form: "Check the form and try again." } };
  if (unknownKeys(body, INQUIRY_KEYS).length > 0)
    return { ok: false, errors: { form: "Check the form and try again." } };
  if (!isIdempotencyKey(body.idempotencyKey)) return { ok: false, errors: { form: "Refresh the page and try again." } };

  const read = new FieldReader(body);
  const businessName = read.text("businessName", "your business name", LIMITS.short, { required: true });
  const firstName = read.text("firstName", "your first name", LIMITS.name, { required: true });
  const lastName = read.text("lastName", "your last name", LIMITS.name, { required: true });
  const email = read.email("email");
  const businessType = read.choice<BusinessType>("businessType", "a business type", ids(BUSINESS_TYPES), {
    required: true,
  });
  const businessTypeOther =
    businessType === "other"
      ? read.text("businessTypeOther", "your business type", LIMITS.short, { required: true })
      : null;
  const city = read.text("city", "a city", LIMITS.city, { required: true });
  const state = read.choice<UsState>("state", "a state", ids(US_STATES), { required: true });
  const zip = read.zip("zip");
  const phone = read.phone("phone");
  const title = read.text("title", "a title", LIMITS.name);
  const website = read.url("website");
  const street = read.text("street", "a street address", LIMITS.street);
  const locationCount = read.choice<LocationCount>("locationCount", "a location count", ids(LOCATION_COUNTS));
  const flavorIds = read.flavors("flavorIds");
  const openingQuantity = read.choice<OpeningQuantity>("openingQuantity", "a quantity range", ids(OPENING_QUANTITIES));
  const sampleInterest = read.choice<SampleInterest>("sampleInterest", "a sample preference", ids(SAMPLE_INTEREST));
  const referral = read.choice<Referral>("referral", "how you heard about us", ids(REFERRALS));
  const notes = read.text("notes", "your notes", LIMITS.notes, { multiline: true });
  const marketingOptIn = body.marketingOptIn === undefined ? false : read.boolean("marketingOptIn");
  if (body.contactConsentShown !== true) read.errors.form = "Refresh the page and try again.";

  if (!read.ok() || !businessName || !firstName || !lastName || !email || !businessType || !city || !state || !zip) {
    return { ok: false, errors: read.errors };
  }
  const elapsed = typeof body.elapsedMs === "number" ? body.elapsedMs : null;
  const suspicious =
    (typeof body.companyFax === "string" && body.companyFax.trim() !== "") || (elapsed !== null && elapsed < 2500);

  return {
    ok: true,
    value: {
      idempotencyKey: body.idempotencyKey,
      emailNormalized: email.normalized,
      marketingOptIn,
      suspicious,
      fields: {
        businessName,
        firstName,
        lastName,
        email: email.email,
        businessType,
        businessTypeOther,
        city,
        state,
        zip,
        phone,
        title,
        website,
        street,
        locationCount,
        flavorIds,
        openingQuantity,
        sampleInterest,
        referral,
        notes,
      },
    },
  };
}

export type LocationInput = {
  name: string;
  street: string;
  street2: string | null;
  city: string;
  state: UsState;
  zip: string;
  phone: string | null;
  email: string | null;
};

export const LOCATION_KEYS = ["name", "street", "street2", "city", "state", "zip", "phone", "email"] as const;

export function validateLocation(body: Record<string, unknown>): Validated<LocationInput> {
  const read = new FieldReader(body);
  const name = read.text("name", "a location name", LIMITS.short, { required: true });
  const street = read.text("street", "a street address", LIMITS.street, { required: true });
  const street2 = read.text("street2", "a second address line", LIMITS.street);
  const city = read.text("city", "a city", LIMITS.city, { required: true });
  const state = read.choice<UsState>("state", "a state", ids(US_STATES), { required: true });
  const zip = read.zip("zip");
  const phone = read.phone("phone");
  const email = read.email("email", { required: false });
  if (!read.ok() || !name || !street || !city || !state || !zip) return { ok: false, errors: read.errors };
  return { ok: true, value: { name, street, street2, city, state, zip, phone, email: email?.normalized ?? null } };
}
