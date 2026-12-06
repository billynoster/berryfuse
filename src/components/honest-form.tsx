"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { submitContact, submitRetailInquiry, type EngagementResult } from "@/lib/engagement";
import {
  LAUNCH_FORM_NOTE,
  LAUNCH_NOT_SAVED_MESSAGE,
  LAUNCH_PRIVACY_LINE,
  readLaunchSignupResult,
  type LaunchSignupResult,
} from "@/lib/launch-signup";

type HonestFormProps = {
  intent: "launch" | "contact" | "retail";
  tone?: "ink" | "ivory";
};

const copy = {
  launch: {
    note: LAUNCH_FORM_NOTE,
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

type ShownResult = EngagementResult | LaunchSignupResult;

export function HonestForm({ intent, tone = "ink" }: HonestFormProps) {
  const id = useId();
  const details = copy[intent];
  const buttonClass = tone === "ivory" ? "btn-ivory" : "btn-ink";
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ShownResult | null>(null);
  const submitLock = useRef(false);
  const note = details.note;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (intent !== "launch") {
      if (intent === "retail") setResult(submitRetailInquiry(email, message));
      else setResult(submitContact(email, message));
      return;
    }
    if (submitLock.current) return;
    submitLock.current = true;
    setPending(true);
    setResult(null);
    try {
      const response = await fetch("/api/launch", {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      let payload: unknown = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      setResult(readLaunchSignupResult(payload, response.ok));
    } catch {
      setResult({ ok: false, status: "error", message: LAUNCH_NOT_SAVED_MESSAGE });
    } finally {
      submitLock.current = false;
      setPending(false);
    }
  }

  const invalid = result?.status === "invalid";
  const statusText = pending ? "Saving…" : (result?.message ?? "");

  return (
    <form onSubmit={onSubmit} noValidate className="mt-6 max-w-md" aria-busy={pending}>
      <p id={`${id}-note`}>{note}</p>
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
          disabled={pending}
          aria-invalid={invalid && result.message.includes("email") ? true : undefined}
          aria-describedby={`${id}-note${statusText ? ` ${id}-status` : ""}`}
          className="mt-2 min-h-11 w-full border-2 border-ink bg-ivory px-3 text-[16px] text-ink disabled:opacity-60"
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
      <button type="submit" className={`${buttonClass} mt-4 disabled:opacity-60`} disabled={pending}>
        {pending ? "Saving…" : details.button}
      </button>
      <p id={`${id}-status`} role="status" className="mt-4">
        {statusText}
      </p>
      {intent === "launch" ? (
        <p className="mt-4 text-[14px] leading-5">
          {LAUNCH_PRIVACY_LINE} <Link href="/privacy">Read the privacy note</Link>.
        </p>
      ) : null}
    </form>
  );
}
