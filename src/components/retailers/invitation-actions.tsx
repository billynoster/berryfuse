"use client";

import { useState } from "react";
import { messageFor, postJson } from "@/components/retailers/use-json-action";

/** Sends a sign-in link to the invited address only. The invitee never types an email here. */
export function ContinueInvitation({ token }: { token: string }) {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setPending(true);
    setError(null);
    const result = await postJson("/api/retailers/invitations/continue", { token });
    setPending(false);
    if (result.body.ok) setSent(result.body.message ?? "Check your email for a sign-in link.");
    else if (result.body.error === "invitation-unavailable") window.location.reload();
    else setError(messageFor(result));
  }

  if (sent) {
    return (
      <p role="status" className="bf-notice mt-8 font-medium">
        {sent}
      </p>
    );
  }
  return (
    <div className="mt-8">
      <button type="button" className="btn-ink disabled:opacity-60" disabled={pending} onClick={onClick}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
      {error ? (
        <p role="alert" className="bf-error mt-3">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AcceptInvitation({ token }: { token: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setPending(true);
    setError(null);
    const result = await postJson("/api/retailers/invitations/accept", { token });
    if (result.body.ok && typeof result.body.redirect === "string") {
      window.location.assign(result.body.redirect);
      return;
    }
    setPending(false);
    setError(messageFor(result));
  }

  return (
    <div className="mt-8">
      <button type="button" className="btn-ink disabled:opacity-60" disabled={pending} onClick={onClick}>
        {pending ? "Joining…" : "Accept invitation"}
      </button>
      {error ? (
        <p role="alert" className="bf-error mt-3">
          {error}
        </p>
      ) : null}
    </div>
  );
}
