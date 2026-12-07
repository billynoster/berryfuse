"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

export type JsonBody = {
  ok?: boolean;
  error?: string;
  errors?: Record<string, string>;
  message?: string;
  redirect?: string;
  [key: string]: unknown;
};

export type JsonResult = { status: number; body: JsonBody };

const NETWORK_MESSAGE = "We couldn't reach Berry Fuse. Check your connection and try again. Nothing was lost.";

export async function postJson(url: string, payload: unknown): Promise<JsonResult> {
  try {
    const response = await fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = (await response.json().catch(() => ({}))) as JsonBody;
    return { status: response.status, body };
  } catch {
    return { status: 0, body: { ok: false, error: "network", message: NETWORK_MESSAGE } };
  }
}

export function messageFor({ status, body }: JsonResult): string {
  if (body.message) return body.message;
  if (body.errors?.form) return body.errors.form;
  if (status === 400 && body.errors) return "Check the highlighted fields.";
  if (status === 403) return "That request wasn't allowed. Refresh the page and try again.";
  if (status === 404) return "That item wasn't found, or you no longer have access to it.";
  if (status === 409) return "That changed since the page loaded. Refresh and try again.";
  if (status === 429) return "Too many attempts. Wait a few minutes and try again.";
  return "That didn't save. Your changes are still here, so try again.";
}

type SubmitOptions = {
  /** Refresh server components after success (default true). */
  refresh?: boolean;
  successMessage?: string;
};

/** POSTs JSON, keeps field errors and a status message, and refreshes server data on success. */
export function useJsonAction(url: string) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const lock = useRef(false);

  async function submit(
    payload: unknown,
    { refresh = true, successMessage }: SubmitOptions = {},
  ): Promise<JsonBody | null> {
    if (lock.current) return null;
    lock.current = true;
    setPending(true);
    setMessage(null);
    const result = await postJson(url, payload);
    lock.current = false;
    setPending(false);

    if (result.status === 401) {
      // A full navigation drops client-cached data from the expired session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/retailers/sign-in?expired=1&next=${encodeURIComponent(window.location.pathname)}`);
      return null;
    }
    if (result.status === 409 && result.body.error === "select-business" && result.body.redirect) {
      window.location.assign(result.body.redirect);
      return null;
    }
    if (result.body.ok) {
      setErrors({});
      if (result.body.redirect) {
        window.location.assign(result.body.redirect);
        return result.body;
      }
      if (successMessage) setMessage({ tone: "ok", text: successMessage });
      if (refresh) router.refresh();
      return result.body;
    }
    setErrors(result.body.errors && !result.body.errors.form ? result.body.errors : {});
    setMessage({ tone: "error", text: messageFor(result) });
    return null;
  }

  return { pending, errors, setErrors, message, setMessage, submit };
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}
