import { productName } from "@/lib/catalog";
import { labelFor, OPENING_QUANTITIES, SAMPLE_INTEREST, SAMPLE_STATUSES } from "@/lib/retail/constants";
import type { RetailTx } from "@/lib/retail/db";
import type { RetailDeps } from "@/lib/retail/deps";
import { formatDateTime, renderEmail, type RenderedEmail } from "@/lib/retail/email-templates";
import { TransportError } from "@/lib/retail/mailer";
import {
  COLLECTIONS,
  type EmailTemplateId,
  type NotificationJob,
  type RecipientRef,
  type RetailBusiness,
  type RetailInquiry,
  type RetailInvitation,
  type RetailLocation,
  type RetailSampleRequest,
  type RetailSupportRequest,
} from "@/lib/retail/types";

export const MAX_ATTEMPTS = 6;
const BACKOFF_MINUTES = [1, 5, 30, 120, 720];
const LEASE_MS = 60_000;

function recipientKey(recipient: RecipientRef): string {
  return recipient.type === "founder" ? "founder" : recipient.type;
}

/** Deterministic, so a retried event can never create a second job for the same message. */
export function jobIdFor(template: EmailTemplateId, eventId: string, recipient: RecipientRef): string {
  return `${template}__${eventId}__${recipientKey(recipient)}`;
}

export function enqueueJob(
  tx: RetailTx,
  args: {
    eventId: string;
    template: EmailTemplateId;
    recipient: RecipientRef;
    subject: { collection: string; id: string };
    now: Date;
    retryable?: boolean;
  },
): string {
  const id = jobIdFor(args.template, args.eventId, args.recipient);
  const job: NotificationJob = {
    eventId: args.eventId,
    template: args.template,
    recipient: args.recipient,
    subject: args.subject,
    state: "pending",
    attempts: 0,
    maxAttempts: args.retryable === false ? 1 : MAX_ATTEMPTS,
    nextAttemptAt: args.now,
    leaseUntil: null,
    providerMessageId: null,
    lastError: null,
    retryable: args.retryable !== false,
    createdAt: args.now,
    updatedAt: args.now,
    sentAt: null,
  };
  tx.create(COLLECTIONS.jobs, id, job);
  return id;
}

class ResolveError extends Error {
  constructor(readonly category: "missing-record" | "needs-reissue" | "no-recipient") {
    super(category);
  }
}

function flavorList(ids: string[]): string {
  return ids.length ? ids.map((id) => productName(id)).join(", ") : "None selected";
}

async function businessName(deps: RetailDeps, id: string): Promise<string> {
  const business = await deps.db.get<RetailBusiness>(COLLECTIONS.businesses, id);
  return business?.name ?? "your business";
}

async function resolveRecipient(deps: RetailDeps, recipient: RecipientRef): Promise<string> {
  switch (recipient.type) {
    case "founder":
      if (!deps.config.founderEmail) throw new ResolveError("no-recipient");
      return deps.config.founderEmail;
    case "user":
      return recipient.email;
    case "inquiry": {
      const inquiry = await deps.db.get<RetailInquiry>(COLLECTIONS.inquiries, recipient.id);
      if (!inquiry) throw new ResolveError("missing-record");
      return inquiry.email;
    }
    case "invitation": {
      const invitation = await deps.db.get<RetailInvitation>(COLLECTIONS.invitations, recipient.id);
      if (!invitation) throw new ResolveError("missing-record");
      return invitation.emailNormalized;
    }
    case "sample": {
      const sample = await deps.db.get<RetailSampleRequest>(COLLECTIONS.samples, recipient.id);
      if (!sample) throw new ResolveError("missing-record");
      return sample.requesterEmail;
    }
    case "support": {
      const support = await deps.db.get<RetailSupportRequest>(COLLECTIONS.support, recipient.id);
      if (!support) throw new ResolveError("missing-record");
      return support.requesterEmail;
    }
  }
}

async function renderJob(
  deps: RetailDeps,
  job: NotificationJob,
  secrets: Record<string, string> | undefined,
): Promise<RenderedEmail> {
  const origin = deps.config.appOrigin;
  const { collection, id } = job.subject;
  switch (job.template) {
    case "inquiry-receipt":
    case "founder-inquiry": {
      const inquiry = await deps.db.get<RetailInquiry>(collection, id);
      if (!inquiry) throw new ResolveError("missing-record");
      if (job.template === "inquiry-receipt") {
        return renderEmail(job.template, {
          data: { firstName: inquiry.firstName, businessName: inquiry.businessName },
        });
      }
      return renderEmail(job.template, {
        data: {
          businessName: inquiry.businessName,
          city: inquiry.city,
          state: inquiry.state,
          adminUrl: `${origin}/admin/retailers/inquiries/${id}`,
        },
        rows: [
          ["Submitted", formatDateTime(inquiry.createdAt)],
          ["Business", `${inquiry.businessName}, ${inquiry.city}, ${inquiry.state}`],
          ["Primary contact", `${inquiry.firstName} ${inquiry.lastName}`],
          ["Flavors", flavorList(inquiry.flavorIds)],
          ["Opening quantity", labelFor(OPENING_QUANTITIES, inquiry.openingQuantity)],
          ["Samples", labelFor(SAMPLE_INTEREST, inquiry.sampleInterest)],
        ],
      });
    }
    case "invitation": {
      if (!secrets?.url) throw new ResolveError("needs-reissue");
      const invitation = await deps.db.get<RetailInvitation>(collection, id);
      if (!invitation) throw new ResolveError("missing-record");
      return renderEmail(job.template, {
        data: {
          firstName: invitation.firstName,
          businessName: await businessName(deps, invitation.businessId),
          expiry: formatDateTime(invitation.expiresAt),
          url: secrets.url,
        },
      });
    }
    case "sign-in": {
      if (!secrets?.url || !secrets.expiry) throw new ResolveError("needs-reissue");
      return renderEmail(job.template, { data: { url: secrets.url, expiry: secrets.expiry } });
    }
    case "founder-sample":
    case "sample-receipt":
    case "sample-status": {
      const sample = await deps.db.get<RetailSampleRequest>(collection, id);
      if (!sample) throw new ResolveError("missing-record");
      const name = await businessName(deps, sample.businessId);
      const portalUrl = `${origin}/retailers/samples`;
      if (job.template === "founder-sample") {
        const location = await deps.db.get<RetailLocation>(COLLECTIONS.locations, sample.locationId);
        return renderEmail(job.template, {
          data: { businessName: name, adminUrl: `${origin}/admin/retailers/samples` },
          rows: [
            ["Requested", formatDateTime(sample.createdAt)],
            ["Business", name],
            [
              "Location",
              location
                ? `${location.name}, ${location.city}, ${location.state}`
                : `${sample.delivery.city}, ${sample.delivery.state}`,
            ],
            ["Flavors", flavorList(sample.flavorIds)],
          ],
        });
      }
      if (job.template === "sample-receipt")
        return renderEmail(job.template, { data: { businessName: name, portalUrl } });
      const statusLabel = labelFor(SAMPLE_STATUSES, sample.status);
      const rows: [string, string][] = [];
      if (sample.tracking?.carrier) rows.push(["Carrier", sample.tracking.carrier]);
      if (sample.tracking?.number) rows.push(["Tracking", sample.tracking.number]);
      const detail =
        sample.status === "shipped"
          ? sample.handoff === "local"
            ? "We've arranged a local hand-off and will coordinate with you directly."
            : "It's on its way. Delivery times depend on the carrier."
          : sample.status === "waitlisted"
            ? "Samples are limited right now. We'll update you when that changes."
            : "";
      return renderEmail(job.template, {
        data: { businessName: name, statusLabel, statusDetail: detail, portalUrl },
        rows,
      });
    }
    case "founder-support":
    case "support-receipt": {
      const support = await deps.db.get<RetailSupportRequest>(collection, id);
      if (!support) throw new ResolveError("missing-record");
      const name = await businessName(deps, support.businessId);
      if (job.template === "support-receipt") {
        return renderEmail(job.template, {
          data: { subject: support.subject, portalUrl: `${origin}/retailers/support` },
        });
      }
      return renderEmail(job.template, {
        data: { businessName: name, adminUrl: `${origin}/admin/retailers/support` },
        rows: [
          ["Received", formatDateTime(support.createdAt)],
          ["Business", name],
          ["Subject", support.subject],
        ],
      });
    }
  }
}

function backoff(attempts: number): number {
  return (BACKOFF_MINUTES[Math.min(attempts - 1, BACKOFF_MINUTES.length - 1)] ?? 60) * 60_000;
}

/**
 * Claims a job, sends it once and records the outcome. Never throws: a saved record
 * stays saved when email fails, and the failure is visible to admins.
 */
export async function deliverJob(
  deps: RetailDeps,
  jobId: string,
  options: { secrets?: Record<string, string>; force?: boolean } = {},
): Promise<NotificationJob["state"] | "skipped"> {
  const now = deps.now();
  let job: NotificationJob | null = null;
  try {
    job = await deps.db.runTransaction(async (tx) => {
      const current = await tx.get<NotificationJob>(COLLECTIONS.jobs, jobId);
      if (!current || current.state === "sent") return null;
      if (current.state === "sending" && current.leaseUntil && current.leaseUntil > now) return null;
      if (current.state === "failed" && !options.force) return null;
      if (!options.force && current.nextAttemptAt > now) return null;
      const claimed: NotificationJob = {
        ...current,
        state: "sending",
        attempts: current.attempts + 1,
        leaseUntil: new Date(now.getTime() + LEASE_MS),
        updatedAt: now,
      };
      tx.set(COLLECTIONS.jobs, jobId, claimed);
      return claimed;
    });
  } catch {
    return "skipped";
  }
  if (!job) return "skipped";

  let outcome: Partial<NotificationJob>;
  try {
    if (!deps.mailer) throw new TransportError("not-configured", true);
    const to = await resolveRecipient(deps, job.recipient);
    const rendered = await renderJob(deps, job, options.secrets);
    const result = await deps.mailer.send({ to, ...rendered, idempotencyKey: jobId });
    outcome = { state: "sent", providerMessageId: result.id, sentAt: deps.now(), lastError: null, leaseUntil: null };
  } catch (error) {
    const category = error instanceof TransportError || error instanceof ResolveError ? error.category : "unexpected";
    const transient = error instanceof TransportError ? error.transient : false;
    const canRetry = job.retryable && transient && job.attempts < job.maxAttempts;
    outcome = {
      state: canRetry ? "pending" : "failed",
      lastError: category,
      leaseUntil: null,
      nextAttemptAt: canRetry ? new Date(deps.now().getTime() + backoff(job.attempts)) : job.nextAttemptAt,
    };
    console.error(`Notification ${job.template} failed (${category})`);
  }
  try {
    await deps.db.update(COLLECTIONS.jobs, jobId, { ...outcome, updatedAt: deps.now() });
  } catch {
    console.error(`Notification ${job.template} outcome not recorded`);
  }
  return outcome.state ?? "failed";
}

/** Sends due jobs and reclaims expired leases. Called by the scheduler endpoint and admins. */
export async function runDueJobs(
  deps: RetailDeps,
  limit = 25,
): Promise<{ attempted: number; sent: number; failed: number }> {
  const now = deps.now();
  const [pending, stale] = await Promise.all([
    deps.db.query<NotificationJob>(COLLECTIONS.jobs, {
      where: [
        ["state", "==", "pending"],
        ["nextAttemptAt", "<=", now],
      ],
      orderBy: { field: "nextAttemptAt", direction: "asc" },
      limit,
    }),
    deps.db.query<NotificationJob>(COLLECTIONS.jobs, {
      where: [
        ["state", "==", "sending"],
        ["leaseUntil", "<=", now],
      ],
      limit,
    }),
  ]);
  let sent = 0;
  let failed = 0;
  for (const doc of [...pending, ...stale]) {
    if (!doc.data.retryable) {
      await deps.db.update(COLLECTIONS.jobs, doc.id, {
        state: "failed",
        lastError: "needs-reissue",
        leaseUntil: null,
        updatedAt: now,
      });
      failed += 1;
      continue;
    }
    if (doc.data.state === "sending") {
      await deps.db.update(COLLECTIONS.jobs, doc.id, { state: "pending", leaseUntil: null, updatedAt: now });
    }
    const state = await deliverJob(deps, doc.id);
    if (state === "sent") sent += 1;
    if (state === "failed") failed += 1;
  }
  return { attempted: pending.length + stale.length, sent, failed };
}

export const JOB_ERROR_LABELS: Record<string, string> = {
  "not-configured": "Email is not configured",
  rejected: "Provider rejected the message",
  "rate-limited": "Provider rate limit",
  "provider-error": "Provider error",
  network: "Network error",
  "missing-record": "Source record missing",
  "needs-reissue": "One-time link not retained — resend instead",
  "no-recipient": "Recipient not configured",
  unexpected: "Unexpected error",
};
