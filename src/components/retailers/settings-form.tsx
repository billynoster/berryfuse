"use client";

import { useState, type FormEvent } from "react";
import { Checkbox, SelectField, TextField } from "@/components/retailers/fields";
import { useJsonAction } from "@/components/retailers/use-json-action";
import { BUSINESS_TYPES, LIMITS, US_STATES } from "@/lib/retail/constants";

export type SettingsValues = {
  name: string;
  type: string;
  typeOther: string;
  website: string;
  street: string;
  city: string;
  state: string;
  zip: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  title: string;
  contactByEmail: boolean;
  contactByPhone: boolean;
};

type TextKey = Exclude<keyof SettingsValues, "contactByEmail" | "contactByPhone">;

export function SettingsForm({ initial }: { initial: SettingsValues }) {
  const [values, setValues] = useState(initial);
  const action = useJsonAction("/api/retailers/portal/settings.update");

  const field = (name: TextKey) => ({
    id: `settings-${name}`,
    name,
    value: values[name],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    error: action.errors[name],
    disabled: action.pending,
  });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await action.submit(
      { ...values, typeOther: values.type === "other" ? values.typeOther : "" },
      { successMessage: "Settings saved." },
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid max-w-3xl gap-10" aria-busy={action.pending}>
      <fieldset className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <legend className="mb-4 text-[28px] leading-tight font-bold">Business</legend>
        <TextField
          {...field("name")}
          label="Business name"
          autoComplete="organization"
          maxLength={LIMITS.short}
          className="sm:col-span-2"
        />
        <SelectField {...field("type")} label="Business type" options={BUSINESS_TYPES} />
        {values.type === "other" ? (
          <TextField {...field("typeOther")} label="Describe your business" maxLength={LIMITS.short} />
        ) : (
          <div aria-hidden="true" />
        )}
        <TextField
          {...field("website")}
          label="Website"
          type="url"
          inputMode="url"
          autoComplete="url"
          maxLength={LIMITS.url}
          optional
          className="sm:col-span-2"
        />
        <TextField
          {...field("street")}
          label="Street address"
          autoComplete="street-address"
          maxLength={LIMITS.street}
          optional
          className="sm:col-span-2"
        />
        <TextField {...field("city")} label="City" autoComplete="address-level2" maxLength={LIMITS.city} />
        <SelectField
          {...field("state")}
          label="State"
          autoComplete="address-level1"
          options={US_STATES}
          placeholder="Choose a state"
        />
        <TextField {...field("zip")} label="ZIP code" autoComplete="postal-code" maxLength={10} />
      </fieldset>

      <fieldset className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <legend className="mb-4 text-[28px] leading-tight font-bold">Main contact</legend>
        <TextField {...field("firstName")} label="First name" autoComplete="given-name" maxLength={LIMITS.name} />
        <TextField {...field("lastName")} label="Last name" autoComplete="family-name" maxLength={LIMITS.name} />
        <TextField
          {...field("email")}
          label="Contact email"
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={LIMITS.email}
        />
        <TextField
          {...field("phone")}
          label="Phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={LIMITS.phone}
          optional
        />
        <TextField
          {...field("title")}
          label="Title"
          autoComplete="organization-title"
          maxLength={LIMITS.name}
          optional
        />
      </fieldset>

      <fieldset aria-describedby={action.errors.contactByEmail ? "settings-contact-error" : undefined}>
        <legend className="mb-2 text-[28px] leading-tight font-bold">How we may contact you</legend>
        <Checkbox
          id="settings-contactByEmail"
          label="Email"
          checked={values.contactByEmail}
          onChange={(checked) => setValues((current) => ({ ...current, contactByEmail: checked }))}
          disabled={action.pending}
        />
        <Checkbox
          id="settings-contactByPhone"
          label="Phone"
          checked={values.contactByPhone}
          onChange={(checked) => setValues((current) => ({ ...current, contactByPhone: checked }))}
          disabled={action.pending}
        />
        {action.errors.contactByEmail ? (
          <p id="settings-contact-error" className="bf-error">
            {action.errors.contactByEmail}
          </p>
        ) : null}
        <p className="mt-2 text-[16px] leading-[22px]">
          Account emails like sign-in links and sample updates are always sent to the signed-in address.
        </p>
      </fieldset>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn-ink disabled:opacity-60" disabled={action.pending}>
          {action.pending ? "Saving…" : "Save settings"}
        </button>
        <p role="status" className={action.message?.tone === "error" ? "bf-error" : "font-bold"}>
          {action.message?.text ?? ""}
        </p>
      </div>
    </form>
  );
}
