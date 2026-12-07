"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { TextField } from "@/components/retailers/fields";
import { EMPTY_LOCATION, LocationFields } from "@/components/retailers/location-form";
import { PreferencesForm } from "@/components/retailers/preferences-form";
import { useJsonAction } from "@/components/retailers/use-json-action";
import { LIMITS } from "@/lib/retail/constants";

const ONBOARDING_URL = "/api/retailers/portal/onboarding.save";
const STEPS = [
  { id: "contact", label: "Your contact details" },
  { id: "location", label: "Your first location" },
  { id: "flavors", label: "Flavor preferences" },
] as const;

type Step = "contact" | "location" | "flavors" | "done";

type OnboardingProps = {
  step: Step;
  businessName: string;
  contact: { firstName: string; lastName: string; email: string; phone: string; title: string };
  flavorIds: string[];
  openingQuantity: string | null;
};

export function OnboardingFlow({ step, businessName, contact, flavorIds, openingQuantity }: OnboardingProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  if (step === "done") {
    return (
      <div className="max-w-2xl">
        <h1 ref={headingRef} tabIndex={-1} className="text-[clamp(40px,5vw,64px)] outline-none">
          You&apos;re all set.
        </h1>
        <p className="mt-6">
          Thanks for setting up {businessName}. We&apos;ll keep you posted as our launch takes shape. You can update any
          of this later.
        </p>
        <Link href="/retailers/dashboard" className="btn-ink mt-8">
          Go to your dashboard
        </Link>
      </div>
    );
  }

  const index = STEPS.findIndex((item) => item.id === step);
  return (
    <div className="grid gap-8">
      <div>
        <p className="text-[16px] leading-[22px] font-bold">
          Step {index + 1} of {STEPS.length}
        </p>
        <ol className="mt-3 flex flex-wrap gap-2" aria-label="Setup steps">
          {STEPS.map((item, itemIndex) => (
            <li
              key={item.id}
              aria-current={item.id === step ? "step" : undefined}
              className={`status-pill ${item.id === step ? "bg-ink text-ivory" : ""} ${itemIndex < index ? "" : itemIndex > index ? "opacity-70" : ""}`}
            >
              {itemIndex < index ? "✓ " : ""}
              {item.label}
            </li>
          ))}
        </ol>
        <h1 ref={headingRef} tabIndex={-1} className="mt-6 text-[clamp(36px,4vw,56px)] outline-none">
          {STEPS[index].label}
        </h1>
      </div>
      {step === "contact" ? <ContactStep initial={contact} /> : null}
      {step === "location" ? <LocationStep /> : null}
      {step === "flavors" ? (
        <div className="grid gap-6">
          <p className="max-w-2xl">
            Which pairings would you like to stock? All six are concepts, so pick as many as you like.
          </p>
          <PreferencesForm
            url={ONBOARDING_URL}
            extra={{ step: "flavors" }}
            initialFlavors={flavorIds}
            initialQuantity={openingQuantity}
            submitLabel="Finish setup"
          />
          <BackButton to="location" />
        </div>
      ) : null}
    </div>
  );
}

function BackButton({ to }: { to: "contact" | "location" }) {
  const action = useJsonAction(ONBOARDING_URL);
  return (
    <div>
      <button
        type="button"
        className="inline-flex min-h-11 items-center font-bold underline disabled:opacity-60"
        disabled={action.pending}
        onClick={() => void action.submit({ step: "back", to })}
      >
        ← Back
      </button>
      {action.message?.tone === "error" ? <p className="bf-error">{action.message.text}</p> : null}
    </div>
  );
}

function ContactStep({ initial }: { initial: OnboardingProps["contact"] }) {
  const [values, setValues] = useState(initial);
  const action = useJsonAction(ONBOARDING_URL);
  const field = (name: keyof typeof values) => ({
    id: `onb-${name}`,
    name,
    value: values[name],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
    error: action.errors[name],
    disabled: action.pending,
  });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await action.submit({ step: "contact", ...values });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid max-w-2xl gap-6" aria-busy={action.pending}>
      <p>Who should we contact about your partnership? We filled this in from your inquiry.</p>
      <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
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
      </div>
      <StepActions pending={action.pending} message={action.message} />
    </form>
  );
}

function LocationStep() {
  const [values, setValues] = useState(EMPTY_LOCATION);
  const action = useJsonAction(ONBOARDING_URL);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await action.submit({ step: "location", ...values });
  }

  return (
    <div className="grid gap-6">
      <form noValidate onSubmit={onSubmit} className="grid max-w-3xl gap-6" aria-busy={action.pending}>
        <p>Where would Berry Fuse go? You can add more locations later. We won&apos;t list your store publicly.</p>
        <LocationFields
          prefix="onb-loc"
          values={values}
          onChange={setValues}
          errors={action.errors}
          disabled={action.pending}
        />
        <StepActions pending={action.pending} message={action.message}>
          <button
            type="button"
            className="inline-flex min-h-11 items-center font-bold underline disabled:opacity-60"
            disabled={action.pending}
            onClick={() => void action.submit({ step: "location", skip: true })}
          >
            Skip for now
          </button>
        </StepActions>
      </form>
      <BackButton to="contact" />
    </div>
  );
}

function StepActions({
  pending,
  message,
  children,
}: {
  pending: boolean;
  message: { tone: string; text: string } | null;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4">
      <button type="submit" className="btn-ink disabled:opacity-60" disabled={pending}>
        {pending ? "Saving…" : "Save and continue"}
      </button>
      {children}
      <p role="status" className={message?.tone === "error" ? "bf-error" : "font-bold"}>
        {message?.text ?? ""}
      </p>
    </div>
  );
}
