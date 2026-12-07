"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { SelectField, TextField } from "@/components/retailers/fields";
import { useJsonAction } from "@/components/retailers/use-json-action";
import { LIMITS, US_STATES } from "@/lib/retail/constants";

export type LocationValues = {
  name: string;
  street: string;
  street2: string;
  city: string;
  state: string;
  zip: string;
  phone: string;
  email: string;
};

export const EMPTY_LOCATION: LocationValues = {
  name: "",
  street: "",
  street2: "",
  city: "",
  state: "",
  zip: "",
  phone: "",
  email: "",
};

type LocationFieldsProps = {
  prefix: string;
  values: LocationValues;
  onChange: (next: LocationValues) => void;
  errors: Record<string, string>;
  disabled?: boolean;
};

export function LocationFields({ prefix, values, onChange, errors, disabled }: LocationFieldsProps) {
  const field = (name: keyof LocationValues) => ({
    id: `${prefix}-${name}`,
    name,
    value: values[name],
    onChange: (event: { target: { value: string } }) => onChange({ ...values, [name]: event.target.value }),
    error: errors[name],
    disabled,
  });
  return (
    <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
      <TextField
        {...field("name")}
        label="Location name"
        maxLength={LIMITS.short}
        hint="For example, Main Street store."
        className="sm:col-span-2"
      />
      <TextField {...field("street")} label="Street address" autoComplete="address-line1" maxLength={LIMITS.street} />
      <TextField
        {...field("street2")}
        label="Suite or unit"
        autoComplete="address-line2"
        maxLength={LIMITS.street}
        optional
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
      <TextField
        {...field("phone")}
        label="Store phone"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        maxLength={LIMITS.phone}
        optional
      />
      <TextField
        {...field("email")}
        label="Store email"
        type="email"
        inputMode="email"
        autoComplete="email"
        maxLength={LIMITS.email}
        optional
      />
    </div>
  );
}

type LocationFormProps = {
  id?: string;
  initial?: LocationValues;
  submitLabel: string;
  onDone?: () => void;
};

export function LocationForm({ id, initial = EMPTY_LOCATION, submitLabel, onDone }: LocationFormProps) {
  const [values, setValues] = useState(initial);
  const action = useJsonAction(
    id ? "/api/retailers/portal/locations.update" : "/api/retailers/portal/locations.create",
  );

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await action.submit(
      { ...(id ? { id } : {}), ...values },
      { successMessage: id ? "Location saved." : "Location added." },
    );
    if (saved) {
      if (!id) setValues(EMPTY_LOCATION);
      onDone?.();
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid gap-6" aria-busy={action.pending}>
      <LocationFields
        prefix={id ? `loc-${id}` : "loc-new"}
        values={values}
        onChange={setValues}
        errors={action.errors}
        disabled={action.pending}
      />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn-ink disabled:opacity-60" disabled={action.pending}>
          {action.pending ? "Saving…" : submitLabel}
        </button>
        {onDone && id ? (
          <button type="button" className="inline-flex min-h-11 items-center font-bold underline" onClick={onDone}>
            Cancel
          </button>
        ) : null}
        <p role="status" className={action.message?.tone === "error" ? "bf-error" : "font-bold"}>
          {action.message?.text ?? ""}
        </p>
      </div>
    </form>
  );
}

export function EditableLocation({
  id,
  initial,
  children,
}: {
  id: string;
  initial: LocationValues;
  children: ReactNode;
}) {
  const [editing, setEditing] = useState(false);
  if (editing)
    return <LocationForm id={id} initial={initial} submitLabel="Save location" onDone={() => setEditing(false)} />;
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      {children}
      <button type="button" className="btn-line" onClick={() => setEditing(true)}>
        Edit
      </button>
    </div>
  );
}
