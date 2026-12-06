/**
 * Launch-list signup. The browser posts to /api/launch.
 * Firestore is written only on the server, with the Cloud Run service account.
 */

export const LAUNCH_SIGNUPS_COLLECTION = "launchSignups";
export const LAUNCH_SIGNUP_SOURCE = "site-form" as const;

export const LAUNCH_SAVED_MESSAGE = "Saved. This address is stored for launch updates.";
export const LAUNCH_NOT_SAVED_MESSAGE = "Nothing was saved.";
export const LAUNCH_EMAIL_REQUIRED_MESSAGE = "Enter an email address.";
export const LAUNCH_EMAIL_INVALID_MESSAGE = "Enter a valid email address.";
export const LAUNCH_FORM_NOTE = "We'll store your email for launch updates.";
export const LAUNCH_PRIVACY_LINE =
  "Your address is stored for launch updates. Each note will include a way to unsubscribe.";

const NORMAL_EMAIL =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export type LaunchSignupResult =
  | { ok: true; status: "saved"; message: string }
  | { ok: false; status: "invalid" | "error"; message: string };

export type LaunchSignupStore = {
  /** Creates the document, or reports that this address already has one. */
  createIfAbsent(email: string): Promise<"created" | "exists">;
};

export function launchSignupFields<T>(email: string, createdAt: T) {
  return {
    email,
    createdAt,
    source: LAUNCH_SIGNUP_SOURCE,
  };
}

export function isAlreadyExistsError(error: unknown): boolean {
  if (typeof error !== "object" || error === null || !("code" in error)) return false;
  const code = (error as { code: unknown }).code;
  return code === 6 || code === "6" || code === "already-exists" || code === "ALREADY_EXISTS";
}

export function validateLaunchEmail(
  value: unknown,
): { ok: true; email: string } | { ok: false; reason: "empty" | "invalid" } {
  if (typeof value !== "string") return { ok: false, reason: "invalid" };
  const email = value.trim().toLowerCase();
  if (!email) return { ok: false, reason: "empty" };
  if (email.length > 254 || email.includes("..") || !NORMAL_EMAIL.test(email)) {
    return { ok: false, reason: "invalid" };
  }
  const at = email.lastIndexOf("@");
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const tld = domain.slice(domain.lastIndexOf(".") + 1);
  if (local.startsWith(".") || local.endsWith(".") || !/^[a-z]{2,}$/.test(tld)) {
    return { ok: false, reason: "invalid" };
  }
  return { ok: true, email };
}

export async function saveLaunchSignup(raw: unknown, store: LaunchSignupStore): Promise<LaunchSignupResult> {
  const validated = validateLaunchEmail(raw);
  if (!validated.ok) {
    return {
      ok: false,
      status: "invalid",
      message: validated.reason === "empty" ? LAUNCH_EMAIL_REQUIRED_MESSAGE : LAUNCH_EMAIL_INVALID_MESSAGE,
    };
  }
  try {
    await store.createIfAbsent(validated.email);
  } catch (error) {
    console.error(`Launch signup write failed (${errorCode(error)})`);
    return { ok: false, status: "error", message: LAUNCH_NOT_SAVED_MESSAGE };
  }
  return { ok: true, status: "saved", message: LAUNCH_SAVED_MESSAGE };
}

export function readLaunchSignupResult(payload: unknown, httpOk: boolean): LaunchSignupResult {
  if (!isRecord(payload)) {
    return { ok: false, status: "error", message: LAUNCH_NOT_SAVED_MESSAGE };
  }
  if (httpOk && payload.ok === true && payload.status === "saved" && payload.message === LAUNCH_SAVED_MESSAGE) {
    return { ok: true, status: "saved", message: LAUNCH_SAVED_MESSAGE };
  }
  if (
    payload.ok === false &&
    payload.status === "invalid" &&
    (payload.message === LAUNCH_EMAIL_REQUIRED_MESSAGE || payload.message === LAUNCH_EMAIL_INVALID_MESSAGE)
  ) {
    return { ok: false, status: "invalid", message: payload.message };
  }
  return { ok: false, status: "error", message: LAUNCH_NOT_SAVED_MESSAGE };
}

export async function handleLaunchSignup(request: Request, store: LaunchSignupStore): Promise<Response> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return launchResponse(
      { ok: false, status: "invalid", message: LAUNCH_EMAIL_REQUIRED_MESSAGE },
      400,
    );
  }
  if (!isRecord(payload) || !("email" in payload)) {
    return launchResponse(
      { ok: false, status: "invalid", message: LAUNCH_EMAIL_REQUIRED_MESSAGE },
      400,
    );
  }
  const result = await saveLaunchSignup(payload.email, store);
  const status = result.status === "saved" ? 200 : result.status === "invalid" ? 400 : 500;
  return launchResponse(result, status);
}

function launchResponse(body: LaunchSignupResult, status: number): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function errorCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code: unknown }).code;
    if (typeof code === "number" || typeof code === "string") return String(code);
  }
  return "unknown";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
