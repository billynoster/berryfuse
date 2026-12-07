"use client";

import { useState, type FormEvent } from "react";
import { Checkbox, SelectField, TextArea, TextField } from "@/components/retailers/fields";
import { FlavorPicker } from "@/components/retailers/flavor-picker";
import { newIdempotencyKey, useJsonAction } from "@/components/retailers/use-json-action";
import { LIMITS } from "@/lib/retail/constants";

export type SampleLocationOption = { id: string; label: string; address: string; blocked: boolean };

type SampleRequestFormProps = {
  locations: SampleLocationOption[];
  defaultFlavors: string[];
  defaultRecipient: { name: string; email: string; phone: string };
};

export function SampleRequestForm({ locations, defaultFlavors, defaultRecipient }: SampleRequestFormProps) {
  const available = locations.filter((location) => !location.blocked);
  const [locationId, setLocationId] = useState(available.length === 1 ? available[0].id : "");
  const [flavors, setFlavors] = useState(defaultFlavors);
  const [recipient, setRecipient] = useState(defaultRecipient);
  const [notes, setNotes] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [key, setKey] = useState(newIdempotencyKey);
  const action = useJsonAction("/api/retailers/portal/samples.create");
  const chosen = locations.find((location) => location.id === locationId);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await action.submit(
      {
        idempotencyKey: key,
        locationId,
        flavorIds: flavors,
        recipientName: recipient.name,
        recipientEmail: recipient.email,
        recipientPhone: recipient.phone,
        notes,
        addressConfirmed: confirmed,
      },
      { successMessage: "Request sent. We'll email you when its status changes." },
    );
    if (saved) {
      setKey(newIdempotencyKey());
      setConfirmed(false);
      setNotes("");
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid max-w-2xl gap-6" aria-busy={action.pending}>
      <SelectField
        id="sample-location"
        label="Deliver to"
        options={locations.map((location) => ({
          id: location.id,
          label: location.blocked ? `${location.label} (request already open)` : location.label,
        }))}
        placeholder="Choose a location"
        value={locationId}
        onChange={(event) => {
          setLocationId(event.target.value);
          setConfirmed(false);
        }}
        error={action.errors.locationId}
        disabled={action.pending}
      />
      <div>
        <FlavorPicker
          variant="compact"
          idPrefix="sample-flavor"
          selection={flavors}
          onChange={setFlavors}
          disabled={action.pending}
        />
        {action.errors.flavorIds ? <p className="bf-error mt-2">{action.errors.flavorIds}</p> : null}
      </div>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
        <TextField
          id="sample-recipientName"
          label="Recipient name"
          autoComplete="name"
          maxLength={LIMITS.short}
          value={recipient.name}
          onChange={(event) => setRecipient({ ...recipient, name: event.target.value })}
          error={action.errors.recipientName}
          disabled={action.pending}
        />
        <TextField
          id="sample-recipientEmail"
          label="Recipient email"
          type="email"
          inputMode="email"
          autoComplete="email"
          maxLength={LIMITS.email}
          value={recipient.email}
          onChange={(event) => setRecipient({ ...recipient, email: event.target.value })}
          error={action.errors.recipientEmail}
          disabled={action.pending}
        />
        <TextField
          id="sample-recipientPhone"
          label="Recipient phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={LIMITS.phone}
          value={recipient.phone}
          onChange={(event) => setRecipient({ ...recipient, phone: event.target.value })}
          error={action.errors.recipientPhone}
          disabled={action.pending}
          optional
        />
      </div>
      <TextArea
        id="sample-notes"
        label="Delivery notes"
        maxLength={LIMITS.notes}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        error={action.errors.notes}
        disabled={action.pending}
        optional
        rows={3}
      />
      <Checkbox
        id="sample-addressConfirmed"
        label={chosen ? `This address is right: ${chosen.address}` : "Choose a location, then confirm its address."}
        checked={confirmed}
        onChange={setConfirmed}
        disabled={action.pending || !chosen}
        error={action.errors.addressConfirmed}
      />
      <p className="text-[16px] leading-[22px]">
        Samples depend on availability once our first batches are ready. Sending a request doesn&apos;t guarantee or
        schedule a shipment.
      </p>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn-ink disabled:opacity-60" disabled={action.pending}>
          {action.pending ? "Sending…" : "Request samples"}
        </button>
        <p role="status" className={action.message?.tone === "error" ? "bf-error" : "font-bold"}>
          {action.message?.text ?? ""}
        </p>
      </div>
    </form>
  );
}
