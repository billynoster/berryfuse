"use client";

import { useState, type FormEvent } from "react";
import { SelectField } from "@/components/retailers/fields";
import { FlavorPicker } from "@/components/retailers/flavor-picker";
import { useJsonAction } from "@/components/retailers/use-json-action";
import { OPENING_QUANTITIES } from "@/lib/retail/constants";

type PreferencesFormProps = {
  url: string;
  initialFlavors: string[];
  initialQuantity: string | null;
  extra?: Record<string, unknown>;
  submitLabel?: string;
  onSaved?: () => void;
};

export function PreferencesForm({
  url,
  initialFlavors,
  initialQuantity,
  extra,
  submitLabel = "Save preferences",
  onSaved,
}: PreferencesFormProps) {
  const [flavors, setFlavors] = useState(initialFlavors);
  const [quantity, setQuantity] = useState(initialQuantity ?? "");
  const { pending, errors, message, submit } = useJsonAction(url);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await submit(
      { ...extra, flavorIds: flavors, openingQuantity: quantity || null },
      { successMessage: "Preferences saved." },
    );
    if (saved) onSaved?.();
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid max-w-2xl gap-6" aria-busy={pending}>
      <FlavorPicker variant="compact" idPrefix="pref" selection={flavors} onChange={setFlavors} disabled={pending} />
      {errors.flavorIds ? <p className="bf-error">{errors.flavorIds}</p> : null}
      <SelectField
        id="pref-openingQuantity"
        label="Potential opening quantity"
        options={OPENING_QUANTITIES}
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
        error={errors.openingQuantity}
        disabled={pending}
        optional
        hint="A rough, nonbinding estimate in cans across all locations. It isn't an order."
      />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn-ink disabled:opacity-60" disabled={pending}>
          {pending ? "Saving…" : submitLabel}
        </button>
        <p role="status" className={message?.tone === "error" ? "bf-error" : "font-bold"}>
          {message?.text ?? ""}
        </p>
      </div>
    </form>
  );
}
