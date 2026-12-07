"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Checkbox,
  ErrorSummary,
  RadioGroup,
  SelectField,
  TextArea,
  TextField,
  type SummaryItem,
} from "@/components/retailers/fields";
import { FlavorPicker } from "@/components/retailers/flavor-picker";
import { trackRetailEvent } from "@/lib/retail/analytics";
import {
  BUSINESS_TYPES,
  CONTACT_CONSENT_COPY,
  LIMITS,
  LOCATION_COUNTS,
  MARKETING_CONSENT_COPY,
  OPENING_QUANTITIES,
  REFERRALS,
  SAMPLE_INTEREST,
  US_STATES,
} from "@/lib/retail/constants";
import { validateInquiry } from "@/lib/retail/validation";

const TEXT_FIELDS = [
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
  "openingQuantity",
  "sampleInterest",
  "referral",
  "notes",
] as const;
type TextFieldName = (typeof TEXT_FIELDS)[number];
type Values = Record<TextFieldName, string>;

const EMPTY: Values = Object.fromEntries(TEXT_FIELDS.map((name) => [name, ""])) as Values;
const OPTIONAL_FIELDS: readonly string[] = [
  "phone",
  "title",
  "website",
  "street",
  "locationCount",
  "openingQuantity",
  "sampleInterest",
  "referral",
  "notes",
];
const ERROR_ORDER: readonly string[] = [...TEXT_FIELDS.slice(0, 9), "flavorIds", ...OPTIONAL_FIELDS, "marketingOptIn"];
const NOT_SAVED = "We couldn't save your inquiry. Your answers are still here, so please try again.";

const fieldId = (name: string) => `ri-${name}`;

function newKey(): string {
  return crypto.randomUUID();
}

type Phase = { state: "editing" } | { state: "pending" } | { state: "saved" };

type InquiryFormProps = {
  selection: string[];
  onSelectionChange: (next: string[]) => void;
};

export function InquiryForm({ selection, onSelectionChange }: InquiryFormProps) {
  const [values, setValues] = useState<Values>(EMPTY);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [companyFax, setCompanyFax] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [phase, setPhase] = useState<Phase>({ state: "editing" });
  const [key, setKey] = useState<string | null>(null);
  const mountedAt = useRef<number>(0);
  const started = useRef(false);
  const lock = useRef(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const messageRef = useRef<HTMLParagraphElement>(null);
  const successRef = useRef<HTMLHeadingElement>(null);
  const pending = phase.state === "pending";

  useEffect(() => {
    mountedAt.current = Date.now();
  }, []);

  useEffect(() => {
    if (phase.state === "saved") successRef.current?.focus();
  }, [phase.state]);

  const set = (name: TextFieldName) => (event: { target: { value: string } }) => {
    const value = event.target.value;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const fieldProps = (name: TextFieldName) => ({
    id: fieldId(name),
    name,
    value: values[name],
    onChange: set(name),
    error: errors[name],
    disabled: pending,
  });

  function showErrors(next: Record<string, string>) {
    setErrors(next);
    if (Object.keys(next).some((name) => OPTIONAL_FIELDS.includes(name))) setMoreOpen(true);
    requestAnimationFrame(() => summaryRef.current?.focus());
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    setFormMessage(null);
    const idempotencyKey = key ?? newKey();
    if (!key) setKey(idempotencyKey);

    const payload = {
      idempotencyKey,
      ...values,
      businessTypeOther: values.businessType === "other" ? values.businessTypeOther : "",
      flavorIds: selection,
      marketingOptIn,
      contactConsentShown: true,
      companyFax,
      elapsedMs: Date.now() - mountedAt.current,
    };
    const checked = validateInquiry(payload);
    if (!checked.ok) {
      trackRetailEvent("retail_form_submit_failure", { reason: "validation" });
      showErrors(checked.errors);
      return;
    }
    setErrors({});

    lock.current = true;
    setPhase({ state: "pending" });
    try {
      const response = await fetch("/api/retailers/inquiries", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json().catch(() => null)) as {
        ok?: boolean;
        status?: string;
        errors?: Record<string, string>;
        message?: string;
      } | null;
      if (response.ok && body?.ok && body.status === "saved") {
        trackRetailEvent("retail_form_submit_success", { count: selection.length });
        setPhase({ state: "saved" });
        setKey(null);
        return;
      }
      setPhase({ state: "editing" });
      if (response.status === 400 && body?.errors && !body.errors.form) {
        trackRetailEvent("retail_form_submit_failure", { reason: "validation" });
        showErrors(body.errors);
        return;
      }
      trackRetailEvent("retail_form_submit_failure", { reason: response.status === 429 ? "rate-limited" : "server" });
      setFormMessage(body?.errors?.form ?? body?.message ?? NOT_SAVED);
      if (response.status === 409 || body?.errors?.form) setKey(null);
      requestAnimationFrame(() => messageRef.current?.focus());
    } catch {
      trackRetailEvent("retail_form_submit_failure", { reason: "network" });
      setPhase({ state: "editing" });
      setFormMessage(NOT_SAVED);
      requestAnimationFrame(() => messageRef.current?.focus());
    } finally {
      lock.current = false;
    }
  }

  if (phase.state === "saved") {
    return (
      <div className="mt-8 max-w-2xl">
        <h3 ref={successRef} tabIndex={-1} className="text-[clamp(28px,3vw,40px)] leading-tight font-bold outline-none">
          We&apos;re excited to meet you!
        </h3>
        <p className="mt-4" role="status">
          We&apos;ve received your inquiry. We&apos;ll be in touch as our retail plans take shape.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <Link href="/flavors" className="btn-ink">
            Explore flavors
          </Link>
          <Link href="/story" className="inline-flex min-h-11 items-center font-bold underline">
            Our story
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center font-bold underline">
            Home
          </Link>
        </div>
      </div>
    );
  }

  const summaryItems: SummaryItem[] = ERROR_ORDER.filter((name) => errors[name]).map((name) => ({
    id: name === "flavorIds" ? "ri-flavors" : fieldId(name),
    message: errors[name],
  }));

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-busy={pending}
      aria-describedby="ri-required-note"
      className="mt-8 max-w-3xl"
      onFocusCapture={() => {
        if (started.current) return;
        started.current = true;
        trackRetailEvent("retail_form_start", { source: "retailers" });
      }}
    >
      <ErrorSummary items={summaryItems} summaryRef={summaryRef} />
      <p
        ref={messageRef}
        tabIndex={-1}
        role="alert"
        className={formMessage ? "bf-alert mt-4 font-medium outline-none" : "sr-only"}
      >
        {formMessage}
      </p>

      <p id="ri-required-note" className="mt-6 text-[16px] leading-[22px]">
        Every field is required unless it says optional.
      </p>

      <div className="mt-6 grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <TextField
          {...fieldProps("businessName")}
          label="Business name"
          autoComplete="organization"
          maxLength={LIMITS.short}
          className="sm:col-span-2"
        />
        <TextField {...fieldProps("firstName")} label="First name" autoComplete="given-name" maxLength={LIMITS.name} />
        <TextField {...fieldProps("lastName")} label="Last name" autoComplete="family-name" maxLength={LIMITS.name} />
        <TextField
          {...fieldProps("email")}
          label="Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          maxLength={LIMITS.email}
          hint="A personal address is fine."
        />
        <SelectField {...fieldProps("businessType")} label="Business type" options={BUSINESS_TYPES} />
        {values.businessType === "other" ? (
          <TextField
            {...fieldProps("businessTypeOther")}
            label="Describe your business"
            maxLength={LIMITS.short}
            className="sm:col-span-2"
          />
        ) : null}
        <TextField {...fieldProps("city")} label="City" autoComplete="address-level2" maxLength={LIMITS.city} />
        <SelectField
          {...fieldProps("state")}
          label="State"
          autoComplete="address-level1"
          options={US_STATES}
          placeholder="Choose a state"
        />
        <TextField
          {...fieldProps("zip")}
          label="ZIP code"
          autoComplete="postal-code"
          maxLength={10}
          hint="5 digits or ZIP+4."
        />
      </div>

      <div id="ri-flavors" tabIndex={-1} className="mt-8 outline-none">
        <FlavorPicker
          variant="compact"
          idPrefix="ri-flavor"
          selection={selection}
          onChange={onSelectionChange}
          disabled={pending}
        />
        {errors.flavorIds ? <p className="bf-error mt-2">{errors.flavorIds}</p> : null}
      </div>

      <details
        className="mt-8 border-t-2 border-ink pt-2"
        open={moreOpen}
        onToggle={(event) => setMoreOpen(event.currentTarget.open)}
      >
        <summary className="flex min-h-11 cursor-pointer items-center text-[18px] font-bold">
          Add more details <span className="ml-1 font-medium">(optional)</span>
        </summary>
        <div className="mt-4 grid gap-x-6 gap-y-5 sm:grid-cols-2">
          <TextField
            {...fieldProps("phone")}
            label="Phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={LIMITS.phone}
            optional
          />
          <TextField
            {...fieldProps("title")}
            label="Your title"
            autoComplete="organization-title"
            maxLength={LIMITS.name}
            optional
          />
          <TextField
            {...fieldProps("website")}
            label="Website"
            type="url"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            maxLength={LIMITS.url}
            optional
          />
          <TextField
            {...fieldProps("street")}
            label="Street address"
            autoComplete="street-address"
            maxLength={LIMITS.street}
            optional
          />
          <SelectField
            {...fieldProps("locationCount")}
            label="Number of locations"
            options={LOCATION_COUNTS}
            optional
          />
          <SelectField
            {...fieldProps("openingQuantity")}
            label="Potential opening quantity"
            options={OPENING_QUANTITIES}
            optional
            hint="A rough, nonbinding estimate in cans across all locations."
          />
          <RadioGroup
            id={fieldId("sampleInterest")}
            legend="Interested in samples when available?"
            options={SAMPLE_INTEREST}
            value={values.sampleInterest}
            onChange={(value) => setValues((current) => ({ ...current, sampleInterest: value }))}
            error={errors.sampleInterest}
            disabled={pending}
            optional
            hint="Letting us know doesn't schedule a shipment."
            className="sm:col-span-2"
          />
          <SelectField {...fieldProps("referral")} label="How did you hear about us?" options={REFERRALS} optional />
          <TextArea
            {...fieldProps("notes")}
            label="Anything else we should know?"
            maxLength={LIMITS.notes}
            optional
            className="sm:col-span-2"
          />
        </div>
      </details>

      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="ri-companyFax">Company fax (leave blank)</label>
        <input
          id="ri-companyFax"
          name="companyFax"
          tabIndex={-1}
          autoComplete="off"
          value={companyFax}
          onChange={(event) => setCompanyFax(event.target.value)}
        />
      </div>

      <div className="mt-8 border-t-2 border-ink pt-6">
        <Checkbox
          id={fieldId("marketingOptIn")}
          label={MARKETING_CONSENT_COPY}
          checked={marketingOptIn}
          onChange={setMarketingOptIn}
          disabled={pending}
          error={errors.marketingOptIn}
        />
        <p className="mt-4 text-[16px] leading-[22px]">
          {CONTACT_CONSENT_COPY} Read our <Link href="/privacy">Privacy Policy</Link>.
        </p>
        <button type="submit" className="btn-ink mt-6 disabled:opacity-60" disabled={pending}>
          {pending ? "Submitting…" : "Submit retail inquiry"}
        </button>
        <p className="sr-only" role="status">
          {pending ? "Submitting your inquiry." : ""}
        </p>
      </div>
    </form>
  );
}
