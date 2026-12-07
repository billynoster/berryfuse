"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { TextField } from "@/components/retailers/fields";
import { messageFor, postJson } from "@/components/retailers/use-json-action";
import { validateLaunchEmail } from "@/lib/launch-signup";

type CallbackFormProps = {
  code: string;
  next: string | null;
  prefillEmail: string | null;
};

/** Finishing sign-in is a deliberate POST, so link scanners that open the URL can't use it up. */
export function CallbackForm({ code, next, prefillEmail }: CallbackFormProps) {
  const [email, setEmail] = useState(prefillEmail ?? "");
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    if (!validateLaunchEmail(email).ok) {
      setError("Enter the email address the link was sent to.");
      return;
    }
    setError(null);
    setFailure(null);
    setPending(true);
    const result = await postJson("/api/retailers/auth/complete", { email, code, ...(next ? { next } : {}) });
    if (result.body.ok && typeof result.body.redirect === "string") {
      window.location.assign(result.body.redirect);
      return;
    }
    setPending(false);
    if (result.body.errors?.email) setError(result.body.errors.email);
    else setFailure(messageFor(result));
  }

  return (
    <>
      {failure ? (
        <div role="alert" className="bf-alert mt-6">
          <p className="font-medium">{failure}</p>
          <Link href="/retailers/sign-in" className="mt-2 inline-flex min-h-11 items-center font-bold underline">
            Request a new link
          </Link>
        </div>
      ) : null}
      <form noValidate onSubmit={onSubmit} className="mt-8 max-w-md" aria-busy={pending}>
        <TextField
          id="callback-email"
          label="Confirm your email"
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={error ?? undefined}
          disabled={pending}
          hint={prefillEmail ? undefined : "Opening the link on a different device? Enter the address it was sent to."}
        />
        <button type="submit" className="btn-ink mt-6 disabled:opacity-60" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </>
  );
}
