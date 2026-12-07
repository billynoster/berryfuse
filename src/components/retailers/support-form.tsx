"use client";

import { useState, type FormEvent } from "react";
import { TextArea, TextField } from "@/components/retailers/fields";
import { newIdempotencyKey, useJsonAction } from "@/components/retailers/use-json-action";
import { LIMITS } from "@/lib/retail/constants";

export function SupportForm() {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [key, setKey] = useState(newIdempotencyKey);
  const action = useJsonAction("/api/retailers/portal/support.create");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const saved = await action.submit(
      { idempotencyKey: key, subject, body },
      { successMessage: "Thanks. We got your question and emailed you a receipt." },
    );
    if (saved) {
      setSubject("");
      setBody("");
      setKey(newIdempotencyKey());
    }
  }

  return (
    <form noValidate onSubmit={onSubmit} className="grid max-w-2xl gap-5" aria-busy={action.pending}>
      <TextField
        id="support-subject"
        label="Subject"
        maxLength={LIMITS.subject}
        value={subject}
        onChange={(event) => setSubject(event.target.value)}
        error={action.errors.subject}
        disabled={action.pending}
      />
      <TextArea
        id="support-body"
        label="Your question"
        maxLength={LIMITS.body}
        rows={6}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        error={action.errors.body}
        disabled={action.pending}
      />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn-ink disabled:opacity-60" disabled={action.pending}>
          {action.pending ? "Sending…" : "Send question"}
        </button>
        <p role="status" className={action.message?.tone === "error" ? "bf-error" : "font-bold"}>
          {action.message?.text ?? ""}
        </p>
      </div>
    </form>
  );
}
