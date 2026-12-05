"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { submitContact, submitLaunchEmail, submitRetailInquiry, type EngagementResult } from "@/lib/engagement";

type HonestFormProps = {
  intent: "launch" | "contact" | "retail";
  tone?: "ink" | "ivory";
};

const copy = {
  launch: {
    note: "Launch updates are not open yet. An email address entered here is not saved.",
    button: "Notify me",
    messageLabel: "",
  },
  contact: {
    note: "Contact messages are not being collected yet. Nothing you enter is saved.",
    button: "Send message",
    messageLabel: "Message",
  },
  retail: {
    note: "Retail inquiries are not being collected yet. Nothing you enter is saved.",
    button: "Send inquiry",
    messageLabel: "About your store",
  },
} as const;

export function HonestForm({ intent, tone = "ink" }: HonestFormProps) {
  const id = useId();
  const details = copy[intent];
  const buttonClass = tone === "ivory" ? "btn-ivory" : "btn-ink";
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<EngagementResult | null>(null);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (intent === "launch") {
      setResult(submitLaunchEmail(email));
      return;
    }
    if (intent === "retail") {
      setResult(submitRetailInquiry(email, message));
      return;
    }
    setResult(submitContact(email, message));
  }

  const invalid = result?.status === "invalid";

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 max-w-md">
      <p id={`${id}-note`}>{details.note}</p>
      <div className="mt-4">
        <label htmlFor={`${id}-email`} className="text-[16px] leading-[22px] font-medium">
          Email
        </label>
        <input
          id={`${id}-email`}
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={invalid && result.message.includes("email") ? true : undefined}
          aria-describedby={`${id}-note${result ? ` ${id}-status` : ""}`}
          className="mt-2 min-h-11 w-full border-2 border-ink bg-ivory px-3 text-[16px] text-ink"
        />
      </div>
      {intent === "launch" ? null : (
        <div className="mt-4">
          <label htmlFor={`${id}-message`} className="text-[16px] leading-[22px] font-medium">
            {details.messageLabel}
          </label>
          <textarea
            id={`${id}-message`}
            name="message"
            rows={4}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            aria-invalid={invalid && result.message.includes("message") ? true : undefined}
            aria-describedby={`${id}-note`}
            className="mt-2 w-full border-2 border-ink bg-ivory px-3 py-2 text-[16px] text-ink"
          />
        </div>
      )}
      <button type="submit" className={`${buttonClass} mt-4`}>
        {details.button}
      </button>
      <p id={`${id}-status`} role="status" className="mt-4">
        {result?.message ?? ""}
      </p>
      {intent === "launch" ? (
        <p className="mt-4 text-[14px] leading-5">
          Read the <Link href="/privacy">privacy note</Link>. When the list is open, every note will include a way to
          unsubscribe. No address is stored today.
        </p>
      ) : null}
    </form>
  );
}
