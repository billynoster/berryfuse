import { auditEvent, recordAudit, writeAudit } from "@/lib/retail/audit";
import { createInvitation } from "@/lib/retail/auth";
import { checkResourceFile, FILE_CHECK_MESSAGES, safeFileName } from "@/lib/retail/blobs";
import {
  ids,
  LEAD_STAGES,
  LIMITS,
  NOTIFY_SAMPLE_STATUSES,
  RESOURCE_KINDS,
  SAMPLE_STATUSES,
  SAMPLE_TRANSITIONS,
  SUPPORT_STATUSES,
  type LeadStage,
  type ResourceKind,
  type SampleStatus,
  type SupportStatus,
} from "@/lib/retail/constants";
import type { RetailDeps } from "@/lib/retail/deps";
import { json, notFound, readCookie, readJson, sameOrigin } from "@/lib/retail/http";
import { deliverJob, enqueueJob, runDueJobs } from "@/lib/retail/notifications";
import { resultResponse, type ActionResult } from "@/lib/retail/portal";
import { portalOpen, resolveAdmin, SESSION_COOKIE, type Viewer } from "@/lib/retail/session";
import { newId } from "@/lib/retail/tokens";
import {
  COLLECTIONS,
  type InternalNote,
  type NotificationJob,
  type RetailAnnouncement,
  type RetailBusiness,
  type RetailInquiry,
  type RetailInvitation,
  type RetailMembership,
  type RetailResource,
  type RetailSampleRequest,
  type RetailSupportRequest,
} from "@/lib/retail/types";
import { FieldReader, unknownKeys } from "@/lib/retail/validation";

const ok = (data?: Record<string, unknown>): ActionResult => ({ ok: true, data });
const fail = (status: number, error: string, message?: string, errors?: Record<string, string>): ActionResult => ({
  ok: false,
  status,
  error,
  message,
  errors,
});
const missing = () => fail(404, "not-found", "That record wasn't found.");

type AdminAction = (deps: RetailDeps, admin: Viewer, body: Record<string, unknown>) => Promise<ActionResult>;

function idOf(body: Record<string, unknown>, key = "id"): string | null {
  const value = body[key];
  return typeof value === "string" && value.length > 0 && value.length <= 120 && !value.includes("/") ? value : null;
}

function strict(body: Record<string, unknown>, allowed: readonly string[]): ActionResult | null {
  return unknownKeys(body, allowed).length ? fail(400, "invalid", "Unexpected fields.") : null;
}

const actor = (admin: Viewer) => ({ type: "admin" as const, id: admin.uid });

const updateInquiry: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id", "stage", "nextAction", "lastContacted"]);
  if (bad) return bad;
  const id = idOf(body);
  if (!id) return missing();
  const read = new FieldReader(body);
  const stage = read.choice<LeadStage>("stage", "a stage", ids(LEAD_STAGES));
  const nextAction = "nextAction" in body ? read.text("nextAction", "a next action", LIMITS.title) : undefined;
  if (stage === "approved") read.errors.stage = "Use Approve to approve an inquiry.";
  if (body.lastContacted !== undefined && body.lastContacted !== "now" && body.lastContacted !== "clear")
    read.errors.lastContacted = "Invalid value.";
  if (!read.ok()) return fail(400, "invalid", undefined, read.errors);
  const now = deps.now();
  return deps.db.runTransaction(async (tx) => {
    const inquiry = await tx.get<RetailInquiry>(COLLECTIONS.inquiries, id);
    if (!inquiry) return missing();
    const patch: Partial<RetailInquiry> = { updatedAt: now };
    if (stage && stage !== inquiry.stage) {
      patch.stage = stage;
      patch.stageUpdatedAt = now;
    }
    if (nextAction !== undefined) patch.nextAction = nextAction;
    if (body.lastContacted === "now") patch.lastContactedAt = now;
    if (body.lastContacted === "clear") patch.lastContactedAt = null;
    tx.update(COLLECTIONS.inquiries, id, patch);
    recordAudit(tx, auditEvent(actor(admin), "inquiry", id, "inquiry.updated", now, { stage: patch.stage ?? null }));
    return ok();
  });
};

const addNote: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["subjectType", "subjectId", "body"]);
  if (bad) return bad;
  const subjectId = idOf(body, "subjectId");
  const subjectType = body.subjectType === "inquiry" || body.subjectType === "business" ? body.subjectType : null;
  const read = new FieldReader(body);
  const text = read.text("body", "a note", LIMITS.notes, { required: true, multiline: true });
  if (!subjectId || !subjectType || !text) return fail(400, "invalid", undefined, read.errors);
  const collection = subjectType === "inquiry" ? COLLECTIONS.inquiries : COLLECTIONS.businesses;
  if (!(await deps.db.get(collection, subjectId))) return missing();
  const note: InternalNote = {
    subjectType,
    subjectId,
    body: text,
    authorUid: admin.uid,
    authorEmail: admin.email,
    createdAt: deps.now(),
  };
  await deps.db.create(COLLECTIONS.notes, newId(), note);
  return ok();
};

function businessFromInquiry(inquiry: RetailInquiry, inquiryId: string, adminUid: string, now: Date): RetailBusiness {
  return {
    name: inquiry.businessName,
    type: inquiry.businessType,
    typeOther: inquiry.businessTypeOther,
    contact: {
      firstName: inquiry.firstName,
      lastName: inquiry.lastName,
      email: inquiry.emailNormalized,
      phone: inquiry.phone,
      title: inquiry.title,
    },
    website: inquiry.website,
    street: inquiry.street,
    city: inquiry.city,
    state: inquiry.state,
    zip: inquiry.zip,
    status: "active",
    onboardingStep: "contact",
    onboardingCompletedAt: null,
    flavorIds: inquiry.flavorIds,
    openingQuantity: inquiry.openingQuantity,
    preferencesUpdatedAt: null,
    contactByEmail: true,
    contactByPhone: Boolean(inquiry.phone),
    stockistStatus: "none",
    sourceInquiryIds: [inquiryId],
    approvedAt: now,
    approvedBy: adminUid,
    createdAt: now,
    updatedAt: now,
  };
}

/** Approves once: reuses the linked business, links a reviewed existing one, or creates exactly one. */
export const approveInquiry: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id", "businessId", "send", "email", "firstName"]);
  if (bad) return bad;
  const id = idOf(body);
  if (!id) return missing();
  if (typeof body.send !== "boolean") return fail(400, "invalid", "Choose whether to send an invitation.");
  const read = new FieldReader(body);
  const email = body.send ? read.email("email") : null;
  const firstName = body.send ? read.text("firstName", "a first name", LIMITS.name, { required: true }) : null;
  if (!read.ok()) return fail(400, "invalid", undefined, read.errors);
  const linkTo = body.businessId === undefined || body.businessId === null ? null : idOf(body, "businessId");
  if (body.businessId && !linkTo) return missing();
  const now = deps.now();

  const result = await deps.db.runTransaction(async (tx) => {
    const inquiry = await tx.get<RetailInquiry>(COLLECTIONS.inquiries, id);
    if (!inquiry) return null;
    const targetId = inquiry.businessId ?? linkTo;
    const existing = targetId ? await tx.get<RetailBusiness>(COLLECTIONS.businesses, targetId) : null;
    if (targetId && !existing) return null;
    let businessId: string;
    if (existing && targetId) {
      businessId = targetId;
      if (!existing.sourceInquiryIds.includes(id)) {
        tx.update(COLLECTIONS.businesses, businessId, {
          sourceInquiryIds: [...existing.sourceInquiryIds, id],
          updatedAt: now,
        });
      }
    } else {
      businessId = newId();
      tx.create(COLLECTIONS.businesses, businessId, businessFromInquiry(inquiry, id, admin.uid, now));
    }
    tx.update(COLLECTIONS.inquiries, id, {
      stage: "approved",
      stageUpdatedAt: inquiry.stage === "approved" ? inquiry.stageUpdatedAt : now,
      businessId,
      duplicateReview: inquiry.duplicateReview === "pending" ? "reviewed" : inquiry.duplicateReview,
      updatedAt: now,
    });
    recordAudit(
      tx,
      auditEvent(actor(admin), "inquiry", id, "inquiry.approved", now, { businessId, created: !existing }),
    );
    return { businessId, inquiry };
  });
  if (!result) return missing();
  if (!body.send || !email || !firstName) return ok({ businessId: result.businessId, invitation: null });
  try {
    const invitation = await createInvitation(deps, admin, {
      businessId: result.businessId,
      email: email.normalized,
      firstName,
    });
    return ok({ businessId: result.businessId, invitation });
  } catch {
    return fail(
      409,
      "invitation-failed",
      "Approved, but the invitation couldn't be created. Check the business status and try again.",
    );
  }
};

const linkInquiry: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id", "businessId"]);
  if (bad) return bad;
  const id = idOf(body);
  const businessId = idOf(body, "businessId");
  if (!id || !businessId) return missing();
  const now = deps.now();
  return deps.db.runTransaction(async (tx) => {
    const inquiry = await tx.get<RetailInquiry>(COLLECTIONS.inquiries, id);
    const business = await tx.get<RetailBusiness>(COLLECTIONS.businesses, businessId);
    if (!inquiry || !business) return missing();
    if (inquiry.businessId && inquiry.businessId !== businessId)
      return fail(409, "already-linked", "This inquiry is linked to another business.");
    tx.update(COLLECTIONS.inquiries, id, { businessId, duplicateReview: "reviewed", updatedAt: now });
    if (!business.sourceInquiryIds.includes(id)) {
      tx.update(COLLECTIONS.businesses, businessId, {
        sourceInquiryIds: [...business.sourceInquiryIds, id],
        updatedAt: now,
      });
    }
    recordAudit(tx, auditEvent(actor(admin), "inquiry", id, "inquiry.linked", now, { businessId }));
    return ok();
  });
};

const reviewDuplicate: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id"]);
  if (bad) return bad;
  const id = idOf(body);
  if (!id || !(await deps.db.get(COLLECTIONS.inquiries, id))) return missing();
  const now = deps.now();
  await deps.db.update(COLLECTIONS.inquiries, id, { duplicateReview: "reviewed", updatedAt: now });
  await writeAudit(deps.db, auditEvent(actor(admin), "inquiry", id, "inquiry.duplicate-reviewed", now));
  return ok();
};

const sendInvitation: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["businessId", "email", "firstName"]);
  if (bad) return bad;
  const businessId = idOf(body, "businessId");
  const read = new FieldReader(body);
  const email = read.email("email");
  const firstName = read.text("firstName", "a first name", LIMITS.name, { required: true });
  if (!businessId) return missing();
  if (!email || !firstName) return fail(400, "invalid", undefined, read.errors);
  try {
    const invitation = await createInvitation(deps, admin, { businessId, email: email.normalized, firstName });
    return ok({ invitation });
  } catch {
    return fail(409, "business-inactive", "Invitations can only be sent for active businesses.");
  }
};

const revokeInvitation: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id"]);
  if (bad) return bad;
  const id = idOf(body);
  if (!id) return missing();
  const now = deps.now();
  return deps.db.runTransaction(async (tx) => {
    const invitation = await tx.get<RetailInvitation>(COLLECTIONS.invitations, id);
    if (!invitation) return missing();
    if (invitation.acceptedAt || invitation.revokedAt)
      return fail(409, "not-pending", "Only pending invitations can be revoked.");
    tx.update(COLLECTIONS.invitations, id, { revokedAt: now, revokedReason: "admin" });
    recordAudit(tx, auditEvent(actor(admin), "invitation", id, "invitation.revoked", now));
    return ok();
  });
};

function membershipStatusAction(status: "active" | "suspended"): AdminAction {
  return async (deps, admin, body) => {
    const bad = strict(body, ["id"]);
    if (bad) return bad;
    const id = idOf(body);
    if (!id) return missing();
    const now = deps.now();
    return deps.db.runTransaction(async (tx) => {
      const membership = await tx.get<RetailMembership>(COLLECTIONS.memberships, id);
      if (!membership) return missing();
      tx.update(COLLECTIONS.memberships, id, {
        status,
        suspendedAt: status === "suspended" ? now : null,
        updatedAt: now,
      });
      recordAudit(
        tx,
        auditEvent(
          actor(admin),
          "membership",
          id,
          status === "suspended" ? "membership.suspended" : "membership.reactivated",
          now,
        ),
      );
      return ok();
    });
  };
}

const updateBusiness: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id", "status", "stockistStatus"]);
  if (bad) return bad;
  const id = idOf(body);
  if (!id) return missing();
  const status =
    body.status === undefined
      ? undefined
      : ["active", "suspended", "archived"].includes(body.status as string)
        ? body.status
        : null;
  const stockist =
    body.stockistStatus === undefined
      ? undefined
      : ["none", "active"].includes(body.stockistStatus as string)
        ? body.stockistStatus
        : null;
  if (status === null || stockist === null) return fail(400, "invalid");
  const now = deps.now();
  return deps.db.runTransaction(async (tx) => {
    const business = await tx.get<RetailBusiness>(COLLECTIONS.businesses, id);
    if (!business) return missing();
    tx.update(COLLECTIONS.businesses, id, {
      ...(status ? { status } : {}),
      ...(stockist ? { stockistStatus: stockist } : {}),
      updatedAt: now,
    });
    recordAudit(
      tx,
      auditEvent(actor(admin), "business", id, "business.updated", now, {
        status: (status as string) ?? null,
        stockist: (stockist as string) ?? null,
      }),
    );
    return ok();
  });
};

const transitionSample: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id", "status", "note", "handoff", "carrier", "trackingNumber", "trackingUrl"]);
  if (bad) return bad;
  const id = idOf(body);
  if (!id) return missing();
  const read = new FieldReader(body);
  const status = read.choice<SampleStatus>("status", "a status", ids(SAMPLE_STATUSES), { required: true });
  const note = read.text("note", "a note", LIMITS.notes, { multiline: true });
  const handoff =
    status === "shipped"
      ? read.choice<"carrier" | "local">("handoff", "carrier or local hand-off", ["carrier", "local"], {
          required: true,
        })
      : null;
  const carrier = read.text("carrier", "a carrier", LIMITS.name);
  const trackingNumber = read.text("trackingNumber", "a tracking number", LIMITS.name);
  const trackingUrl = read.url("trackingUrl");
  if (!read.ok() || !status) return fail(400, "invalid", undefined, read.errors);
  const now = deps.now();
  const result = await deps.db.runTransaction(async (tx) => {
    const sample = await tx.get<RetailSampleRequest>(COLLECTIONS.samples, id);
    if (!sample) return missing();
    if (!SAMPLE_TRANSITIONS[sample.status].includes(status)) {
      return fail(409, "invalid-transition", `A ${sample.status} request can't move to ${status}.`);
    }
    const history = [...sample.history, { status, at: now, by: "admin" as const, note }];
    const tracking =
      carrier || trackingNumber || trackingUrl
        ? { carrier, number: trackingNumber, url: trackingUrl }
        : sample.tracking;
    tx.update(COLLECTIONS.samples, id, {
      status,
      history,
      handoff: handoff ?? sample.handoff,
      tracking,
      updatedAt: now,
    });
    let job: string | null = null;
    if (NOTIFY_SAMPLE_STATUSES.includes(status)) {
      job = enqueueJob(tx, {
        eventId: `${id}-${history.length}`,
        template: "sample-status",
        recipient: { type: "sample", id },
        subject: { collection: COLLECTIONS.samples, id },
        now,
      });
    }
    recordAudit(
      tx,
      auditEvent(actor(admin), "sample", id, "sample.transitioned", now, { from: sample.status, to: status }),
    );
    return { ok: true as const, job };
  });
  if ("job" in result) {
    if (result.job) await deliverJob(deps, result.job);
    return ok();
  }
  return result;
};

const RESOURCE_FIELDS = ["title", "description", "kind", "usage", "isConcept"] as const;

export function validateResourceMeta(body: Record<string, unknown>) {
  const read = new FieldReader(body);
  const title = read.text("title", "a title", LIMITS.title, { required: true });
  const description = read.text("description", "a description", LIMITS.notes, { multiline: true }) ?? "";
  const kind = read.choice<ResourceKind>("kind", "a resource type", ids(RESOURCE_KINDS), { required: true });
  const usage = read.text("usage", "usage terms", LIMITS.notes, { required: true, multiline: true });
  const isConcept = body.isConcept === true || body.isConcept === "true" || body.isConcept === "on";
  if (!read.ok() || !title || !kind || !usage) return { ok: false as const, errors: read.errors };
  return { ok: true as const, value: { title, description, kind, usage, isConcept } };
}

const updateResource: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id", ...RESOURCE_FIELDS]);
  if (bad) return bad;
  const id = idOf(body);
  if (!id || !(await deps.db.get(COLLECTIONS.resources, id))) return missing();
  const meta = validateResourceMeta(body);
  if (!meta.ok) return fail(400, "invalid", undefined, meta.errors);
  await deps.db.update(COLLECTIONS.resources, id, { ...meta.value, updatedAt: deps.now() });
  return ok();
};

function contentStatusAction(
  collection: string,
  subjectType: "resource" | "announcement",
  status: "draft" | "published" | "archived",
): AdminAction {
  return async (deps, admin, body) => {
    const bad = strict(body, ["id"]);
    if (bad) return bad;
    const id = idOf(body);
    if (!id) return missing();
    const now = deps.now();
    return deps.db.runTransaction(async (tx) => {
      const item = await tx.get<{ status: string; publishedAt: Date | null }>(collection, id);
      if (!item) return missing();
      tx.update(collection, id, {
        status,
        publishedAt: status === "published" ? (item.publishedAt ?? now) : item.publishedAt,
        updatedAt: now,
      });
      recordAudit(tx, auditEvent(actor(admin), subjectType, id, `${subjectType}.${status}`, now));
      return ok();
    });
  };
}

function validateAnnouncement(body: Record<string, unknown>) {
  const read = new FieldReader(body);
  const title = read.text("title", "a title", LIMITS.title, { required: true });
  const text = read.text("body", "the announcement", LIMITS.announcement, { required: true, multiline: true });
  if (!read.ok() || !title || !text) return { ok: false as const, errors: read.errors };
  return { ok: true as const, value: { title, body: text } };
}

const createAnnouncement: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["title", "body"]);
  if (bad) return bad;
  const valid = validateAnnouncement(body);
  if (!valid.ok) return fail(400, "invalid", undefined, valid.errors);
  const now = deps.now();
  const id = newId();
  const announcement: RetailAnnouncement = {
    ...valid.value,
    status: "draft",
    publishedAt: null,
    createdBy: admin.uid,
    createdAt: now,
    updatedAt: now,
  };
  await deps.db.create(COLLECTIONS.announcements, id, announcement);
  return ok({ id });
};

const updateAnnouncement: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id", "title", "body"]);
  if (bad) return bad;
  const id = idOf(body);
  if (!id || !(await deps.db.get(COLLECTIONS.announcements, id))) return missing();
  const valid = validateAnnouncement(body);
  if (!valid.ok) return fail(400, "invalid", undefined, valid.errors);
  await deps.db.update(COLLECTIONS.announcements, id, { ...valid.value, updatedAt: deps.now() });
  return ok();
};

const updateSupport: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id", "status"]);
  if (bad) return bad;
  const id = idOf(body);
  const read = new FieldReader(body);
  const status = read.choice<SupportStatus>("status", "a status", ids(SUPPORT_STATUSES), { required: true });
  if (!id) return missing();
  if (!status) return fail(400, "invalid", undefined, read.errors);
  if (!(await deps.db.get<RetailSupportRequest>(COLLECTIONS.support, id))) return missing();
  const now = deps.now();
  await deps.db.update(COLLECTIONS.support, id, { status, updatedAt: now });
  await writeAudit(deps.db, auditEvent(actor(admin), "support", id, "support.updated", now, { status }));
  return ok();
};

const retryJob: AdminAction = async (deps, admin, body) => {
  const bad = strict(body, ["id"]);
  if (bad) return bad;
  const id = idOf(body);
  if (!id) return missing();
  const job = await deps.db.get<NotificationJob>(COLLECTIONS.jobs, id);
  if (!job) return missing();
  if (job.state === "sent") return fail(409, "already-sent", "This message was already sent.");
  if (!job.retryable)
    return fail(
      409,
      "needs-reissue",
      "This message held a one-time link. Resend the invitation instead, or ask the partner to request a new sign-in link.",
    );
  const state = await deliverJob(deps, id, { force: true });
  await writeAudit(deps.db, auditEvent(actor(admin), "job", id, "job.retried", deps.now(), { state }));
  return ok({ state });
};

const runJobs: AdminAction = async (deps, _admin, body) => {
  const bad = strict(body, []);
  if (bad) return bad;
  return ok(await runDueJobs(deps));
};

export const ADMIN_ACTIONS: Record<string, AdminAction> = {
  "inquiry.update": updateInquiry,
  "inquiry.approve": approveInquiry,
  "inquiry.link": linkInquiry,
  "inquiry.duplicate-reviewed": reviewDuplicate,
  "note.create": addNote,
  "invitation.send": sendInvitation,
  "invitation.revoke": revokeInvitation,
  "membership.suspend": membershipStatusAction("suspended"),
  "membership.reactivate": membershipStatusAction("active"),
  "business.update": updateBusiness,
  "sample.transition": transitionSample,
  "resource.update": updateResource,
  "resource.publish": contentStatusAction(COLLECTIONS.resources, "resource", "published"),
  "resource.archive": contentStatusAction(COLLECTIONS.resources, "resource", "archived"),
  "resource.draft": contentStatusAction(COLLECTIONS.resources, "resource", "draft"),
  "announcement.create": createAnnouncement,
  "announcement.update": updateAnnouncement,
  "announcement.publish": contentStatusAction(COLLECTIONS.announcements, "announcement", "published"),
  "announcement.archive": contentStatusAction(COLLECTIONS.announcements, "announcement", "archived"),
  "announcement.draft": contentStatusAction(COLLECTIONS.announcements, "announcement", "draft"),
  "support.update": updateSupport,
  "job.retry": retryJob,
  "jobs.run": runJobs,
};

/** Admin APIs look like missing routes to anyone who isn't an active admin. */
export async function handleAdminAction(request: Request, deps: RetailDeps, action: string): Promise<Response> {
  if (!portalOpen(deps)) return notFound();
  if (!sameOrigin(request, deps.config)) return json({ ok: false, error: "forbidden" }, 403);
  const admin = await resolveAdmin(deps, readCookie(request, SESSION_COOKIE));
  if (!admin) return notFound();
  const handler = ADMIN_ACTIONS[action];
  if (!handler) return notFound();
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: "invalid", message: "Unexpected request." }, 400);
  try {
    return resultResponse(await handler(deps, admin, body));
  } catch {
    console.error(`Admin action ${action} failed`);
    return json({ ok: false, error: "unavailable", message: "That didn't save. Try again." }, 503);
  }
}

export async function handleResourceUpload(request: Request, deps: RetailDeps): Promise<Response> {
  if (!portalOpen(deps)) return notFound();
  if (!sameOrigin(request, deps.config)) return json({ ok: false, error: "forbidden" }, 403);
  const admin = await resolveAdmin(deps, readCookie(request, SESSION_COOKIE));
  if (!admin) return notFound();
  if (!deps.blobs)
    return json(
      { ok: false, error: "not-configured", message: "File storage isn't configured yet (RETAIL_RESOURCES_BUCKET)." },
      503,
    );
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > 16 * 1024 * 1024)
    return json({ ok: false, error: "too-large", message: FILE_CHECK_MESSAGES["too-large"] }, 413);
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: "invalid", message: "Upload a file with the form." }, 400);
  }
  const allowed = ["title", "description", "kind", "usage", "isConcept", "file", "replaceId"];
  if ([...form.keys()].some((key) => !allowed.includes(key))) return json({ ok: false, error: "invalid" }, 400);
  const fields: Record<string, unknown> = {};
  for (const key of ["title", "description", "kind", "usage", "isConcept"]) {
    const value = form.get(key);
    if (typeof value === "string") fields[key] = value;
  }
  const meta = validateResourceMeta(fields);
  if (!meta.ok) return json({ ok: false, error: "invalid", errors: meta.errors }, 400);
  const file = form.get("file");
  if (!(file instanceof File))
    return json({ ok: false, error: "invalid", errors: { file: FILE_CHECK_MESSAGES.empty } }, 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const check = checkResourceFile(bytes);
  if (!check.ok) return json({ ok: false, error: "invalid", errors: { file: FILE_CHECK_MESSAGES[check.reason] } }, 400);

  const replaceId = form.get("replaceId");
  const now = deps.now();
  const previous =
    typeof replaceId === "string" && replaceId
      ? await deps.db.get<RetailResource>(COLLECTIONS.resources, replaceId)
      : null;
  if (typeof replaceId === "string" && replaceId && !previous) return notFound();
  const id = previous && typeof replaceId === "string" ? replaceId : newId();
  const version = previous ? previous.version + 1 : 1;
  const fileKey = `retail-resources/${id}/v${version}.${check.extension}`;
  await deps.blobs.put(fileKey, bytes, check.contentType);
  const resource: RetailResource = {
    ...meta.value,
    fileKey,
    fileName: safeFileName(file.name, check.extension),
    contentType: check.contentType,
    bytes: bytes.byteLength,
    version,
    status: previous?.status ?? "draft",
    publishedAt: previous?.publishedAt ?? null,
    createdBy: previous?.createdBy ?? admin.uid,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };
  await deps.db.set(COLLECTIONS.resources, id, resource);
  await writeAudit(
    deps.db,
    auditEvent(actor(admin), "resource", id, previous ? "resource.replaced" : "resource.uploaded", now, {
      version,
      bytes: bytes.byteLength,
    }),
  );
  return json({ ok: true, id, version });
}

/** Signed bearer for Cloud Scheduler. Constant-time compare via digest equality. */
export async function handleRunJobs(request: Request, deps: RetailDeps): Promise<Response> {
  const secret = deps.config.jobsSecret;
  const header = request.headers.get("authorization") ?? "";
  const { timingSafeEqual, createHash } = await import("node:crypto");
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (!secret || !timingSafeEqual(digest(header), digest(`Bearer ${secret}`))) return notFound();
  return json({ ok: true, ...(await runDueJobs(deps)) });
}
