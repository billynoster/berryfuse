import { packSize, slugs } from "@/lib/catalog";
import { validateLaunchEmail } from "@/lib/launch-signup";
import { draftFromOrder, type SelectionMethod } from "@/lib/picks";

/**
 * Build-your-six preference submissions.
 * The browser posts to /api/picks. Firestore is written only on the server.
 * Waitlist addresses stay in launchSignups and are posted separately to /api/launch.
 */

export const PREFERENCE_SUBMISSIONS_COLLECTION = "preferenceSubmissions";
export const LINEUP_VERSION = "1";

export const PICKS_NOT_SAVED_MESSAGE = "Your picks were not saved. Please try again.";
export const WAITLIST_RETRY_MESSAGE =
  "Your picks are saved! We couldn't add you to the waitlist. Please try again.";
export const EMAIL_REQUIRED_FOR_WAITLIST = "Enter an email address to join the waitlist.";
export const EMAIL_WITHOUT_CONSENT = "An email is stored only if you join the waitlist.";

const METHODS: readonly SelectionMethod[] = ["manual", "preset", "modified preset", "shared"];

export type PreferenceWrite = {
  submissionId: string;
  flavorQuantities: Record<string, number>;
  selectionOrder: string[];
  totalCans: number;
  distinctFlavors: number;
  firstSelectedFlavor: string;
  isFullPack: boolean;
  usedOneOfEach: boolean;
  selectionMethod: SelectionMethod;
  waitlistOptIn: boolean;
  subscriberEmail?: string;
  referralSource: string | null;
  utmCampaign: string | null;
  lineupVersion: string;
  idempotencyKey: string;
};

export type PreferenceResult =
  | { ok: true; status: "saved"; submissionId: string }
  | { ok: false; status: "invalid" | "error"; message: string };

export type PreferenceRequest = {
  idempotencyKey: string;
  selectionOrder: string[];
  flavorQuantities: Record<string, number>;
  selectionMethod: SelectionMethod;
  usedOneOfEach: boolean;
  waitlistOptIn: boolean;
  email?: string;
  referralSource: string | null;
  utmCampaign: string | null;
};

export type PreferenceStore = {
  /** Creates the document, or reports that this idempotency key already has one. */
  createIfAbsent(id: string, fields: PreferenceWrite): Promise<"created" | "exists">;
};

export function preferenceFields<T>(submission: PreferenceWrite, createdAt: T) {
  return { ...submission, createdAt };
}

export function cleanCampaignValue(value: unknown): string | null | "invalid" {
  if (value == null || value === "") return null;
  if (typeof value !== "string") return "invalid";
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > 80 || trimmed.includes("@")) return "invalid";
  return trimmed;
}

export function validatePreferenceSubmission(
  body: unknown,
  catalog: readonly string[] = slugs,
  size = packSize,
): { ok: true; submission: PreferenceWrite } | { ok: false; message: string } {
  if (!isRecord(body)) return { ok: false, message: PICKS_NOT_SAVED_MESSAGE };

  const idempotencyKey = body.idempotencyKey;
  if (typeof idempotencyKey !== "string" || !/^[0-9a-f-]{16,80}$/i.test(idempotencyKey)) {
    return { ok: false, message: PICKS_NOT_SAVED_MESSAGE };
  }

  const order = body.selectionOrder;
  if (!Array.isArray(order) || order.length < 1 || order.length > size) {
    return { ok: false, message: PICKS_NOT_SAVED_MESSAGE };
  }
  if (!order.every((item) => typeof item === "string" && catalog.includes(item))) {
    return { ok: false, message: PICKS_NOT_SAVED_MESSAGE };
  }

  const flavorQuantities = quantitiesFromOrder(order, catalog);
  if (body.flavorQuantities !== undefined && !sameQuantities(body.flavorQuantities, flavorQuantities, catalog, size)) {
    return { ok: false, message: PICKS_NOT_SAVED_MESSAGE };
  }

  const selectionMethod = body.selectionMethod;
  if (typeof selectionMethod !== "string" || !METHODS.includes(selectionMethod as SelectionMethod)) {
    return { ok: false, message: PICKS_NOT_SAVED_MESSAGE };
  }

  if (typeof body.usedOneOfEach !== "boolean" || typeof body.waitlistOptIn !== "boolean") {
    return { ok: false, message: PICKS_NOT_SAVED_MESSAGE };
  }

  const referralSource = cleanCampaignValue(body.referralSource);
  const utmCampaign = cleanCampaignValue(body.utmCampaign);
  if (referralSource === "invalid" || utmCampaign === "invalid") {
    return { ok: false, message: PICKS_NOT_SAVED_MESSAGE };
  }

  const submission: PreferenceWrite = {
    submissionId: idempotencyKey,
    flavorQuantities,
    selectionOrder: [...order],
    totalCans: order.length,
    distinctFlavors: new Set(order).size,
    firstSelectedFlavor: order[0],
    isFullPack: order.length === size,
    usedOneOfEach: body.usedOneOfEach,
    selectionMethod: selectionMethod as SelectionMethod,
    waitlistOptIn: body.waitlistOptIn,
    referralSource,
    utmCampaign,
    lineupVersion: LINEUP_VERSION,
    idempotencyKey,
  };

  if (!body.waitlistOptIn) {
    if ("email" in body && body.email != null && body.email !== "") {
      return { ok: false, message: EMAIL_WITHOUT_CONSENT };
    }
    return { ok: true, submission };
  }

  if (typeof body.email !== "string" || body.email.trim() === "") {
    return { ok: false, message: EMAIL_REQUIRED_FOR_WAITLIST };
  }
  const email = validateLaunchEmail(body.email);
  if (!email.ok) {
    return { ok: false, message: "Enter a valid email address." };
  }
  submission.subscriberEmail = email.email;
  return { ok: true, submission };
}

export async function savePreferenceSubmission(
  body: unknown,
  store: PreferenceStore,
): Promise<PreferenceResult> {
  const validated = validatePreferenceSubmission(body);
  if (!validated.ok) return { ok: false, status: "invalid", message: validated.message };
  try {
    await store.createIfAbsent(validated.submission.idempotencyKey, validated.submission);
  } catch (error) {
    console.error(`Preference submission write failed (${errorCode(error)})`);
    return { ok: false, status: "error", message: PICKS_NOT_SAVED_MESSAGE };
  }
  return { ok: true, status: "saved", submissionId: validated.submission.submissionId };
}

export function readPreferenceResult(payload: unknown, httpOk: boolean): PreferenceResult {
  if (!isRecord(payload)) return { ok: false, status: "error", message: PICKS_NOT_SAVED_MESSAGE };
  if (
    httpOk &&
    payload.ok === true &&
    payload.status === "saved" &&
    typeof payload.submissionId === "string" &&
    payload.submissionId.length > 0
  ) {
    return { ok: true, status: "saved", submissionId: payload.submissionId };
  }
  if (payload.ok === false && payload.status === "invalid" && typeof payload.message === "string") {
    return { ok: false, status: "invalid", message: payload.message };
  }
  return { ok: false, status: "error", message: PICKS_NOT_SAVED_MESSAGE };
}

export async function handlePreferenceSubmission(request: Request, store: PreferenceStore): Promise<Response> {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return preferenceResponse({ ok: false, status: "invalid", message: PICKS_NOT_SAVED_MESSAGE }, 400);
  }
  const result = await savePreferenceSubmission(payload, store);
  const status = result.status === "saved" ? 200 : result.status === "invalid" ? 400 : 500;
  return preferenceResponse(result, status);
}

export async function postPreferenceSubmission(body: PreferenceRequest): Promise<PreferenceResult> {
  try {
    const response = await fetch("/api/picks", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }
    return readPreferenceResult(payload, response.ok);
  } catch {
    return { ok: false, status: "error", message: PICKS_NOT_SAVED_MESSAGE };
  }
}

function quantitiesFromOrder(order: readonly string[], catalog: readonly string[]): Record<string, number> {
  return draftFromOrder(order, catalog);
}

function sameQuantities(
  value: unknown,
  expected: Record<string, number>,
  catalog: readonly string[],
  size: number,
): boolean {
  if (!isRecord(value)) return false;
  for (const key of Object.keys(value)) {
    if (!catalog.includes(key)) return false;
    const count = value[key];
    if (typeof count !== "number" || !Number.isInteger(count) || count < 0 || count > size) return false;
  }
  return catalog.every((slug) => (typeof value[slug] === "number" ? value[slug] : 0) === expected[slug]);
}

function preferenceResponse(body: PreferenceResult, status: number): Response {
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
