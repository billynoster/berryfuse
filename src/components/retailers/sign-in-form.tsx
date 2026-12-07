"use client";

import { useRef, useState, type FormEvent } from "react";
import { TextField } from "@/components/retailers/fields";
import { postJson, messageFor } from "@/components/retailers/use-json-action";
import { trackRetailEvent } from "@/lib/retail/analytics";
import { validateLaunchEmail } from "@/lib/launch-signup";

export function SignInForm({ next }: { next: string | null }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!validateLaunchEmail(email).ok) {
      setError("Enter a valid email address.");
      return;
    }
    setError(null);
    setPending(true);
    const result = await postJson("/api/retailers/auth/request-link", { email, ...(next ? { next } : {}) });
    setPending(false);
    if (result.body.ok) {
      trackRetailEvent("retail_sign_in_requested");
      setSent(result.body.message ?? "Check your email for a sign-in link.");
      requestAnimationFrame(() => statusRef.current?.focus());
      return;
    }
    setError(result.body.errors?.email ?? messageFor(result));
  }

  if (sent) {
    return (
      <div className="mt-8">
        <p ref={statusRef} tabIndex={-1} role="status" className="bf-notice font-medium outline-none">
          {sent}
        </p>
        <p className="mt-4 text-[16px] leading-[22px]">
          Didn&apos;t get it? Check spam, or{" "}
          <button type="button" className="font-bold underline" onClick={() => setSent(null)}>
            try again
          </button>
          .
        </p>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={onSubmit} className="mt-8 max-w-md" aria-busy={pending}>
      <TextField
        id="signin-email"
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        spellCheck={false}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={error ?? undefined}
        disabled={pending}
      />
      <button type="submit" className="btn-ink mt-6 disabled:opacity-60" disabled={pending}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
    </form>
  );
}
