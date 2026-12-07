import { LAUNCH_SIGNUPS_COLLECTION } from "@/lib/launch-signup";
import { auditEvent, recordAudit } from "@/lib/retail/audit";
import { CONSENT_COPY_VERSION, CONTACT_CONSENT_COPY, MARKETING_CONSENT_COPY } from "@/lib/retail/constants";
import type { RetailDeps } from "@/lib/retail/deps";
import { clientIp, invalid, json, readJson, sameOrigin, tooMany } from "@/lib/retail/http";
import { deliverJob, enqueueJob } from "@/lib/retail/notifications";
import { allowRequest, RATE_RULES } from "@/lib/retail/rate-limit";
import { sha256 } from "@/lib/retail/tokens";
import { COLLECTIONS, type RetailInquiry } from "@/lib/retail/types";
import { validateInquiry, type ValidInquiry } from "@/lib/retail/validation";

export const INQUIRY_SOURCE = "retailers-page" as const;
export const INQUIRY_NOT_SAVED = "We couldn't save your inquiry. Your answers are still here, so please try again.";

export type InquiryOutcome =
  { ok: true; inquiryId: string; replay: boolean; jobIds: string[] } | { ok: false; reason: "conflict" };

export function inquiryIdFor(idempotencyKey: string): string {
  return `inq_${sha256(`retail-inquiry:${idempotencyKey}`).slice(0, 32)}`;
}

/**
 * Persists the inquiry, notification intent and optional marketing consent in one transaction.
 * The same idempotency key always resolves to the same record.
 */
export async function saveInquiry(deps: RetailDeps, input: ValidInquiry): Promise<InquiryOutcome> {
  const now = deps.now();
  const id = inquiryIdFor(input.idempotencyKey);
  return deps.db.runTransaction(async (tx) => {
    const existing = await tx.get<RetailInquiry>(COLLECTIONS.inquiries, id);
    if (existing) {
      if (existing.emailNormalized !== input.emailNormalized) return { ok: false, reason: "conflict" } as const;
      return { ok: true, inquiryId: id, replay: true, jobIds: [] } as const;
    }
    const earlier = await tx.query<RetailInquiry>(COLLECTIONS.inquiries, {
      where: [["emailNormalized", "==", input.emailNormalized]],
      limit: 20,
    });
    const signup = input.marketingOptIn ? await tx.get(LAUNCH_SIGNUPS_COLLECTION, input.emailNormalized) : null;

    const inquiry: RetailInquiry = {
      ...input.fields,
      idempotencyKey: input.idempotencyKey,
      emailNormalized: input.emailNormalized,
      source: INQUIRY_SOURCE,
      contactConsent: {
        granted: true,
        at: now,
        source: INQUIRY_SOURCE,
        copyVersion: CONSENT_COPY_VERSION,
        copy: CONTACT_CONSENT_COPY,
      },
      marketingConsent: {
        granted: input.marketingOptIn,
        at: input.marketingOptIn ? now : null,
        source: INQUIRY_SOURCE,
        copyVersion: CONSENT_COPY_VERSION,
        copy: MARKETING_CONSENT_COPY,
      },
      stage: "new",
      stageUpdatedAt: now,
      lastContactedAt: null,
      nextAction: null,
      businessId: null,
      possibleDuplicateOf: earlier.map((doc) => doc.id),
      duplicateReview: earlier.length > 0 ? "pending" : "none",
      createdAt: now,
      updatedAt: now,
      ...(input.suspicious ? { suspectedSpam: true } : {}),
    };
    tx.create(COLLECTIONS.inquiries, id, inquiry);

    if (input.marketingOptIn && !signup) {
      tx.create(LAUNCH_SIGNUPS_COLLECTION, input.emailNormalized, {
        email: input.emailNormalized,
        createdAt: now,
        source: "retail-inquiry",
        consent: {
          at: now,
          source: INQUIRY_SOURCE,
          copyVersion: CONSENT_COPY_VERSION,
          copy: MARKETING_CONSENT_COPY,
          inquiryId: id,
        },
      });
    }

    const jobIds: string[] = [];
    if (!input.suspicious) {
      const subject = { collection: COLLECTIONS.inquiries, id };
      jobIds.push(
        enqueueJob(tx, { eventId: id, template: "inquiry-receipt", recipient: { type: "inquiry", id }, subject, now }),
      );
      jobIds.push(
        enqueueJob(tx, { eventId: id, template: "founder-inquiry", recipient: { type: "founder" }, subject, now }),
      );
    }
    recordAudit(
      tx,
      auditEvent({ type: "public", id: null }, "inquiry", id, "inquiry.created", now, { duplicates: earlier.length }),
    );
    return { ok: true, inquiryId: id, replay: false, jobIds } as const;
  });
}

export async function handleInquiry(request: Request, deps: RetailDeps): Promise<Response> {
  if (!sameOrigin(request, deps.config))
    return json({ ok: false, error: "forbidden", message: INQUIRY_NOT_SAVED }, 403);
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: "invalid", message: INQUIRY_NOT_SAVED }, 400);
  const validated = validateInquiry(body);
  if (!validated.ok) return invalid(validated.errors);

  const now = deps.now();
  const ip = clientIp(request);
  const allowed =
    (await allowRequest(deps.db, RATE_RULES.inquiryPerIp, ip, now)) &&
    (await allowRequest(deps.db, RATE_RULES.inquiryPerEmail, validated.value.emailNormalized, now));
  if (!allowed) return tooMany();

  let outcome: InquiryOutcome;
  try {
    outcome = await saveInquiry(deps, validated.value);
  } catch (error) {
    const code =
      typeof error === "object" && error && "code" in error ? String((error as { code: unknown }).code) : "unknown";
    console.error(`Retail inquiry write failed (${code})`);
    return json({ ok: false, error: "unavailable", message: INQUIRY_NOT_SAVED }, 503);
  }
  if (!outcome.ok) return json({ ok: false, error: "conflict", message: "Refresh the page and try again." }, 409);

  for (const jobId of outcome.jobIds) await deliverJob(deps, jobId);
  return json({ ok: true, status: "saved", inquiryId: outcome.inquiryId });
}
