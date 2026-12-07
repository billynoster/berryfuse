import { auditEvent, recordAudit } from "@/lib/retail/audit";
import {
  BUSINESS_TYPES,
  FLAVOR_IDS,
  ids,
  LIMITS,
  OPEN_SAMPLE_STATUSES,
  OPENING_QUANTITIES,
  PARTNER_CANCELLABLE,
  SESSION_TTL_MS,
  US_STATES,
  type BusinessType,
  type OpeningQuantity,
  type UsState,
} from "@/lib/retail/constants";
import type { RetailDeps } from "@/lib/retail/deps";
import {
  clientIp,
  cookieHeader,
  invalid,
  json,
  notFound,
  readCookie,
  readJson,
  sameOrigin,
  tooMany,
  unauthorized,
} from "@/lib/retail/http";
import { deliverJob, enqueueJob } from "@/lib/retail/notifications";
import { allowRequest, RATE_RULES } from "@/lib/retail/rate-limit";
import {
  BUSINESS_COOKIE,
  portalOpen,
  resolvePartner,
  resolveViewer,
  SESSION_COOKIE,
  type PartnerContext,
} from "@/lib/retail/session";
import { newId, sha256 } from "@/lib/retail/tokens";
import {
  COLLECTIONS,
  type BusinessContact,
  type RetailBusiness,
  type RetailLocation,
  type RetailSampleRequest,
  type RetailSupportRequest,
} from "@/lib/retail/types";
import {
  FieldReader,
  isIdempotencyKey,
  LOCATION_KEYS,
  unknownKeys,
  validateLocation,
  type FieldErrors,
} from "@/lib/retail/validation";

export type ActionResult =
  | { ok: true; data?: Record<string, unknown> }
  | { ok: false; status: number; error: string; errors?: FieldErrors; message?: string };

const ok = (data?: Record<string, unknown>): ActionResult => ({ ok: true, data });
const fail = (status: number, error: string, message?: string, errors?: FieldErrors): ActionResult => ({
  ok: false,
  status,
  error,
  message,
  errors,
});
const missing = () => fail(404, "not-found", "That item wasn't found.");

const MAX_LOCATIONS = 50;

function strict(body: Record<string, unknown>, allowed: readonly string[]): ActionResult | null {
  return unknownKeys(body, allowed).length ? fail(400, "invalid", "Check the form and try again.") : null;
}

export function validateContact(
  body: Record<string, unknown>,
): { ok: true; value: BusinessContact } | { ok: false; errors: FieldErrors } {
  const read = new FieldReader(body);
  const firstName = read.text("firstName", "a first name", LIMITS.name, { required: true });
  const lastName = read.text("lastName", "a last name", LIMITS.name, { required: true });
  const email = read.email("email");
  const phone = read.phone("phone");
  const title = read.text("title", "a title", LIMITS.name);
  if (!read.ok() || !firstName || !lastName || !email) return { ok: false, errors: read.errors };
  return { ok: true, value: { firstName, lastName, email: email.normalized, phone, title } };
}

function validatePreferences(body: Record<string, unknown>) {
  const read = new FieldReader(body);
  const flavorIds = read.flavors("flavorIds");
  const openingQuantity = read.choice<OpeningQuantity>("openingQuantity", "a quantity range", ids(OPENING_QUANTITIES));
  return read.ok()
    ? ({ ok: true, flavorIds, openingQuantity } as const)
    : ({ ok: false, errors: read.errors } as const);
}

async function ownLocation(deps: RetailDeps, ctx: PartnerContext, id: unknown): Promise<RetailLocation | null> {
  if (typeof id !== "string" || id.length > 80) return null;
  const location = await deps.db.get<RetailLocation>(COLLECTIONS.locations, id);
  return location && location.businessId === ctx.businessId ? location : null;
}

export async function updatePreferences(
  deps: RetailDeps,
  ctx: PartnerContext,
  body: Record<string, unknown>,
): Promise<ActionResult> {
  const bad = strict(body, ["flavorIds", "openingQuantity"]);
  if (bad) return bad;
  const prefs = validatePreferences(body);
  if (!prefs.ok) return fail(400, "invalid", undefined, prefs.errors);
  const now = deps.now();
  await deps.db.update(COLLECTIONS.businesses, ctx.businessId, {
    flavorIds: prefs.flavorIds,
    openingQuantity: prefs.openingQuantity,
    preferencesUpdatedAt: now,
    updatedAt: now,
  });
  return ok();
}

export async function createLocation(
  deps: RetailDeps,
  ctx: PartnerContext,
  body: Record<string, unknown>,
): Promise<ActionResult> {
  const bad = strict(body, LOCATION_KEYS);
  if (bad) return bad;
  const validated = validateLocation(body);
  if (!validated.ok) return fail(400, "invalid", undefined, validated.errors);
  const existing = await deps.db.query(COLLECTIONS.locations, {
    where: [["businessId", "==", ctx.businessId]],
    limit: MAX_LOCATIONS + 1,
  });
  if (existing.length >= MAX_LOCATIONS) return fail(400, "limit", "Contact us to add more than 50 locations.");
  const now = deps.now();
  const id = newId();
  const location: RetailLocation = {
    businessId: ctx.businessId,
    ...validated.value,
    archived: false,
    archivedAt: null,
    listingConsent: false,
    published: false,
    createdAt: now,
    updatedAt: now,
  };
  await deps.db.create(COLLECTIONS.locations, id, location);
  return ok({ id });
}

export async function updateLocation(
  deps: RetailDeps,
  ctx: PartnerContext,
  body: Record<string, unknown>,
): Promise<ActionResult> {
  const bad = strict(body, ["id", ...LOCATION_KEYS]);
  if (bad) return bad;
  const location = await ownLocation(deps, ctx, body.id);
  if (!location) return missing();
  const validated = validateLocation(body);
  if (!validated.ok) return fail(400, "invalid", undefined, validated.errors);
  await deps.db.update(COLLECTIONS.locations, body.id as string, { ...validated.value, updatedAt: deps.now() });
  return ok();
}

export async function archiveLocation(
  deps: RetailDeps,
  ctx: PartnerContext,
  body: Record<string, unknown>,
): Promise<ActionResult> {
  const bad = strict(body, ["id", "archived"]);
  if (bad) return bad;
  const location = await ownLocation(deps, ctx, body.id);
  if (!location) return missing();
  if (typeof body.archived !== "boolean") return fail(400, "invalid");
  const now = deps.now();
  await deps.db.update(COLLECTIONS.locations, body.id as string, {
    archived: body.archived,
    archivedAt: body.archived ? now : null,
    updatedAt: now,
  });
  return ok();
}

const BLOCKING_SAMPLE_STATUSES = ["requested", "reviewing", "waitlisted", "approved"] as const;

export function sampleIdFor(businessId: string, key: string): string {
  return `smp_${sha256(`${businessId}:${key}`).slice(0, 32)}`;
}

export async function createSampleRequest(
  deps: RetailDeps,
  ctx: PartnerContext,
  body: Record<string, unknown>,
): Promise<ActionResult> {
  const bad = strict(body, [
    "idempotencyKey",
    "locationId",
    "flavorIds",
    "recipientName",
    "recipientEmail",
    "recipientPhone",
    "notes",
    "addressConfirmed",
  ]);
  if (bad) return bad;
  if (!isIdempotencyKey(body.idempotencyKey)) return fail(400, "invalid", "Refresh the page and try again.");
  const read = new FieldReader(body);
  const flavorIds = read.flavors("flavorIds");
  if (flavorIds.length === 0 && !read.errors.flavorIds) read.errors.flavorIds = "Choose at least one flavor.";
  const recipientName = read.text("recipientName", "a recipient name", LIMITS.short, { required: true });
  const recipientEmail = read.email("recipientEmail", { label: "a recipient email" });
  const recipientPhone = read.phone("recipientPhone");
  const notes = read.text("notes", "notes", LIMITS.notes, { multiline: true });
  if (body.addressConfirmed !== true) read.errors.addressConfirmed = "Confirm the delivery address.";
  const location = await ownLocation(deps, ctx, body.locationId);
  if (!location || location.archived) read.errors.locationId = "Choose one of your active locations.";
  if (!read.ok() || !recipientName || !recipientEmail || !location) return fail(400, "invalid", undefined, read.errors);

  const now = deps.now();
  const id = sampleIdFor(ctx.businessId, body.idempotencyKey);
  const result = await deps.db.runTransaction(async (tx) => {
    const existing = await tx.get<RetailSampleRequest>(COLLECTIONS.samples, id);
    if (existing) return { replay: true, jobs: [] as string[] };
    const open = await tx.query<RetailSampleRequest>(COLLECTIONS.samples, {
      where: [
        ["businessId", "==", ctx.businessId],
        ["locationId", "==", body.locationId],
      ],
      limit: 50,
    });
    if (open.some((doc) => (BLOCKING_SAMPLE_STATUSES as readonly string[]).includes(doc.data.status))) return null;
    const sample: RetailSampleRequest = {
      businessId: ctx.businessId,
      locationId: body.locationId as string,
      delivery: {
        name: location.name,
        street: location.street,
        street2: location.street2,
        city: location.city,
        state: location.state,
        zip: location.zip,
      },
      recipient: { name: recipientName, email: recipientEmail.normalized, phone: recipientPhone },
      flavorIds,
      notes,
      status: "requested",
      history: [{ status: "requested", at: now, by: "partner", note: null }],
      handoff: null,
      tracking: null,
      requestedBy: ctx.viewer.uid,
      requesterEmail: ctx.viewer.email,
      createdAt: now,
      updatedAt: now,
    };
    tx.create(COLLECTIONS.samples, id, sample);
    const subject = { collection: COLLECTIONS.samples, id };
    const jobs = [
      enqueueJob(tx, { eventId: id, template: "founder-sample", recipient: { type: "founder" }, subject, now }),
      enqueueJob(tx, { eventId: id, template: "sample-receipt", recipient: { type: "sample", id }, subject, now }),
    ];
    recordAudit(
      tx,
      auditEvent({ type: "partner", id: ctx.viewer.uid }, "sample", id, "sample.requested", now, {
        businessId: ctx.businessId,
      }),
    );
    return { replay: false, jobs };
  });
  if (!result) {
    return fail(
      409,
      "open-request",
      "This location already has an open sample request. You can track or cancel it below.",
    );
  }
  for (const job of result.jobs) await deliverJob(deps, job);
  return ok({ id });
}

export async function cancelSampleRequest(
  deps: RetailDeps,
  ctx: PartnerContext,
  body: Record<string, unknown>,
): Promise<ActionResult> {
  const bad = strict(body, ["id"]);
  if (bad) return bad;
  if (typeof body.id !== "string" || body.id.length > 80) return missing();
  const now = deps.now();
  const id = body.id;
  const outcome = await deps.db.runTransaction(async (tx) => {
    const sample = await tx.get<RetailSampleRequest>(COLLECTIONS.samples, id);
    if (!sample || sample.businessId !== ctx.businessId) return "missing" as const;
    if (!(PARTNER_CANCELLABLE as readonly string[]).includes(sample.status)) return "locked" as const;
    tx.update(COLLECTIONS.samples, id, {
      status: "cancelled",
      history: [...sample.history, { status: "cancelled", at: now, by: "partner", note: null }],
      updatedAt: now,
    });
    recordAudit(tx, auditEvent({ type: "partner", id: ctx.viewer.uid }, "sample", id, "sample.cancelled", now));
    return "ok" as const;
  });
  if (outcome === "missing") return missing();
  if (outcome === "locked")
    return fail(409, "locked", "This request can't be cancelled anymore. Contact us if plans changed.");
  return ok();
}

export async function createSupportRequest(
  deps: RetailDeps,
  ctx: PartnerContext,
  body: Record<string, unknown>,
): Promise<ActionResult> {
  const bad = strict(body, ["idempotencyKey", "subject", "body"]);
  if (bad) return bad;
  if (!isIdempotencyKey(body.idempotencyKey)) return fail(400, "invalid", "Refresh the page and try again.");
  const read = new FieldReader(body);
  const subject = read.text("subject", "a subject", LIMITS.subject, { required: true });
  const text = read.text("body", "your question", LIMITS.body, { required: true, multiline: true });
  if (!read.ok() || !subject || !text) return fail(400, "invalid", undefined, read.errors);
  const now = deps.now();
  const id = `sup_${sha256(`${ctx.businessId}:${body.idempotencyKey}`).slice(0, 32)}`;
  const jobs = await deps.db.runTransaction(async (tx) => {
    if (await tx.get(COLLECTIONS.support, id)) return [] as string[];
    const request: RetailSupportRequest = {
      businessId: ctx.businessId,
      requesterUid: ctx.viewer.uid,
      requesterEmail: ctx.viewer.email,
      subject,
      body: text,
      status: "open",
      createdAt: now,
      updatedAt: now,
    };
    tx.create(COLLECTIONS.support, id, request);
    const ref = { collection: COLLECTIONS.support, id };
    return [
      enqueueJob(tx, { eventId: id, template: "founder-support", recipient: { type: "founder" }, subject: ref, now }),
      enqueueJob(tx, {
        eventId: id,
        template: "support-receipt",
        recipient: { type: "support", id },
        subject: ref,
        now,
      }),
    ];
  });
  for (const job of jobs) await deliverJob(deps, job);
  return ok({ id });
}

export function validateBusinessDetails(body: Record<string, unknown>) {
  const read = new FieldReader(body);
  const name = read.text("name", "your business name", LIMITS.short, { required: true });
  const type = read.choice<BusinessType>("type", "a business type", ids(BUSINESS_TYPES), { required: true });
  const typeOther =
    type === "other" ? read.text("typeOther", "your business type", LIMITS.short, { required: true }) : null;
  const website = read.url("website");
  const street = read.text("street", "a street address", LIMITS.street);
  const city = read.text("city", "a city", LIMITS.city, { required: true });
  const state = read.choice<UsState>("state", "a state", ids(US_STATES), { required: true });
  const zip = read.zip("zip");
  if (!read.ok() || !name || !type || !city || !state || !zip) return { ok: false as const, errors: read.errors };
  return { ok: true as const, value: { name, type, typeOther, website, street, city, state, zip } };
}

const CONTACT_KEYS = ["firstName", "lastName", "email", "phone", "title"] as const;

export async function updateSettings(
  deps: RetailDeps,
  ctx: PartnerContext,
  body: Record<string, unknown>,
): Promise<ActionResult> {
  const bad = strict(body, [
    "name",
    "type",
    "typeOther",
    "website",
    "street",
    "city",
    "state",
    "zip",
    "contactByEmail",
    "contactByPhone",
    ...CONTACT_KEYS,
  ]);
  if (bad) return bad;
  const details = validateBusinessDetails(body);
  const contact = validateContact(body);
  const errors = { ...(details.ok ? {} : details.errors), ...(contact.ok ? {} : contact.errors) };
  if (typeof body.contactByEmail !== "boolean" || typeof body.contactByPhone !== "boolean")
    errors.contactByEmail = "Choose how we may contact you.";
  if (!details.ok || !contact.ok || Object.keys(errors).length) return fail(400, "invalid", undefined, errors);
  const now = deps.now();
  await deps.db.update(COLLECTIONS.businesses, ctx.businessId, {
    ...details.value,
    contact: contact.value,
    contactByEmail: body.contactByEmail,
    contactByPhone: body.contactByPhone,
    updatedAt: now,
  });
  await deps.db.create(
    COLLECTIONS.audit,
    newId(),
    auditEvent({ type: "partner", id: ctx.viewer.uid }, "business", ctx.businessId, "business.settings-updated", now),
  );
  return ok();
}

export async function saveOnboarding(
  deps: RetailDeps,
  ctx: PartnerContext,
  body: Record<string, unknown>,
): Promise<ActionResult> {
  const step = body.step;
  const now = deps.now();
  if (step === "contact") {
    const bad = strict(body, ["step", ...CONTACT_KEYS]);
    if (bad) return bad;
    const contact = validateContact(body);
    if (!contact.ok) return fail(400, "invalid", undefined, contact.errors);
    await deps.db.update(COLLECTIONS.businesses, ctx.businessId, {
      contact: contact.value,
      onboardingStep: "location",
      updatedAt: now,
    });
    return ok({ next: "location" });
  }
  if (step === "location") {
    if (body.skip === true) {
      const bad = strict(body, ["step", "skip"]);
      if (bad) return bad;
    } else {
      const { step: _step, ...rest } = body;
      void _step;
      const created = await createLocation(deps, ctx, rest);
      if (!created.ok) return created;
    }
    await deps.db.update(COLLECTIONS.businesses, ctx.businessId, { onboardingStep: "flavors", updatedAt: now });
    return ok({ next: "flavors" });
  }
  if (step === "flavors") {
    const bad = strict(body, ["step", "flavorIds", "openingQuantity"]);
    if (bad) return bad;
    const prefs = validatePreferences(body);
    if (!prefs.ok) return fail(400, "invalid", undefined, prefs.errors);
    await deps.db.update(COLLECTIONS.businesses, ctx.businessId, {
      flavorIds: prefs.flavorIds,
      openingQuantity: prefs.openingQuantity,
      preferencesUpdatedAt: now,
      onboardingStep: "done",
      onboardingCompletedAt: ctx.business.onboardingCompletedAt ?? now,
      updatedAt: now,
    });
    return ok({ next: "done" });
  }
  if (step === "back") {
    const bad = strict(body, ["step", "to"]);
    if (bad) return bad;
    if (body.to !== "contact" && body.to !== "location") return fail(400, "invalid");
    await deps.db.update(COLLECTIONS.businesses, ctx.businessId, { onboardingStep: body.to, updatedAt: now });
    return ok({ next: body.to });
  }
  return fail(400, "invalid");
}

const ACTIONS: Record<
  string,
  (deps: RetailDeps, ctx: PartnerContext, body: Record<string, unknown>) => Promise<ActionResult>
> = {
  "preferences.update": updatePreferences,
  "locations.create": createLocation,
  "locations.update": updateLocation,
  "locations.archive": archiveLocation,
  "samples.create": createSampleRequest,
  "samples.cancel": cancelSampleRequest,
  "support.create": createSupportRequest,
  "settings.update": updateSettings,
  "onboarding.save": saveOnboarding,
};

export function resultResponse(result: ActionResult): Response {
  if (result.ok) return json({ ok: true, ...(result.data ?? {}) });
  if (result.errors) return invalid(result.errors);
  return json({ ok: false, error: result.error, message: result.message }, result.status);
}

export async function handlePortalAction(request: Request, deps: RetailDeps, action: string): Promise<Response> {
  if (!portalOpen(deps)) return notFound();
  if (!sameOrigin(request, deps.config)) return json({ ok: false, error: "forbidden" }, 403);
  const session = readCookie(request, SESSION_COOKIE);

  if (action === "business.select") {
    const viewer = await resolveViewer(deps, session);
    if (!viewer) return unauthorized();
    const body = await readJson(request, 1024);
    const chosen = viewer.memberships.find((item) => item.membership.businessId === body?.businessId);
    if (!chosen) return notFound();
    return json({ ok: true, redirect: "/retailers/dashboard" }, 200, {
      "Set-Cookie": cookieHeader(BUSINESS_COOKIE, chosen.membership.businessId, deps.config, {
        maxAge: SESSION_TTL_MS / 1000,
      }),
    });
  }

  const handler = ACTIONS[action];
  if (!handler) return notFound();
  const resolution = await resolvePartner(deps, session, readCookie(request, BUSINESS_COOKIE));
  if (resolution.kind === "signed-out") return unauthorized();
  if (resolution.kind === "no-access") return json({ ok: false, error: "forbidden" }, 403);
  if (resolution.kind === "select")
    return json({ ok: false, error: "select-business", redirect: "/retailers/select-business" }, 409);
  if (
    !(await allowRequest(
      deps.db,
      RATE_RULES.partnerWrite,
      `${resolution.ctx.viewer.uid}:${clientIp(request)}`,
      deps.now(),
    ))
  )
    return tooMany();
  const body = await readJson(request);
  if (!body) return json({ ok: false, error: "invalid", message: "Check the form and try again." }, 400);
  try {
    return resultResponse(await handler(deps, resolution.ctx, body));
  } catch {
    console.error(`Portal action ${action} failed`);
    return json(
      { ok: false, error: "unavailable", message: "We couldn't save that. Your changes are still here, so try again." },
      503,
    );
  }
}

export function isOpenSample(sample: RetailSampleRequest): boolean {
  return (OPEN_SAMPLE_STATUSES as readonly string[]).includes(sample.status);
}

export const PORTAL_FLAVOR_IDS = FLAVOR_IDS;

export async function loadBusiness(deps: RetailDeps, id: string): Promise<RetailBusiness | null> {
  return deps.db.get<RetailBusiness>(COLLECTIONS.businesses, id);
}
