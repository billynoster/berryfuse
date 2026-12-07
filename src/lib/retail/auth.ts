import { auditEvent, recordAudit } from "@/lib/retail/audit";
import { INVITATION_TTL_HOURS, SESSION_TTL_MS, SIGN_IN_LINK_TTL_MINUTES } from "@/lib/retail/constants";
import type { RetailDeps } from "@/lib/retail/deps";
import { formatDateTime } from "@/lib/retail/email-templates";
import {
  clearCookieHeader,
  clientIp,
  cookieHeader,
  json,
  notFound,
  readCookie,
  readJson,
  safeNext,
  sameOrigin,
  tooMany,
  unauthorized,
} from "@/lib/retail/http";
import { IdentityError } from "@/lib/retail/identity";
import { deliverJob, enqueueJob } from "@/lib/retail/notifications";
import { allowRequest, RATE_RULES } from "@/lib/retail/rate-limit";
import {
  BUSINESS_COOKIE,
  HINT_COOKIE,
  INVITE_COOKIE,
  membershipId,
  portalOpen,
  resolveViewer,
  SESSION_COOKIE,
  SIGNIN_EMAIL_COOKIE,
} from "@/lib/retail/session";
import { isTokenShape, newId, newSecretToken, sha256 } from "@/lib/retail/tokens";
import {
  COLLECTIONS,
  type InvitationState,
  type RetailAdmin,
  type RetailBusiness,
  type RetailInvitation,
  type RetailMembership,
  type SignInLinkRecord,
} from "@/lib/retail/types";
import { FieldReader } from "@/lib/retail/validation";

export const NEUTRAL_SIGN_IN_MESSAGE =
  "If that email belongs to a Berry Fuse retail partner, we've sent a sign-in link. It expires in 30 minutes.";

export function invitationState(invitation: RetailInvitation, now: Date): InvitationState {
  if (invitation.acceptedAt) return "accepted";
  if (invitation.revokedAt) return "revoked";
  if (invitation.expiresAt <= now) return "expired";
  return "pending";
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "your email";
  return `${local.slice(0, 1)}${"•".repeat(Math.max(1, Math.min(local.length - 1, 6)))}@${domain}`;
}

/** Issues a provider sign-in code, records our own short expiry and one-time use, and emails it. */
export async function issueSignInLink(
  deps: RetailDeps,
  email: string,
  purpose: SignInLinkRecord["purpose"],
  next: string,
): Promise<{ jobId: string; state: string }> {
  if (!deps.identity) throw new IdentityError("provider");
  const now = deps.now();
  const origin = deps.config.appOrigin;
  const code = await deps.identity.createSignInCode(email, `${origin}/retailers/auth/callback`);
  const linkId = sha256(`signin:${code}`);
  const expiresAt = new Date(now.getTime() + SIGN_IN_LINK_TTL_MINUTES * 60_000);
  const jobId = await deps.db.runTransaction(async (tx) => {
    const record: SignInLinkRecord = { emailNormalized: email, purpose, expiresAt, usedAt: null, createdAt: now };
    tx.create(COLLECTIONS.signInLinks, linkId, record);
    return enqueueJob(tx, {
      eventId: linkId,
      template: "sign-in",
      recipient: { type: "user", email },
      subject: { collection: COLLECTIONS.signInLinks, id: linkId },
      now,
      retryable: false,
    });
  });
  const url = `${origin}/retailers/auth/callback?code=${encodeURIComponent(code)}&next=${encodeURIComponent(next)}`;
  const state = await deliverJob(deps, jobId, { secrets: { url, expiry: formatDateTime(expiresAt) } });
  return { jobId, state };
}

async function eligibleForSignIn(deps: RetailDeps, email: string): Promise<boolean> {
  const [admins, memberships] = await Promise.all([
    deps.db.query<RetailAdmin>(COLLECTIONS.admins, { where: [["email", "==", email]], limit: 1 }),
    deps.db.query<RetailMembership>(COLLECTIONS.memberships, {
      where: [
        ["email", "==", email],
        ["status", "==", "active"],
      ],
      limit: 1,
    }),
  ]);
  return admins.some((doc) => doc.data.active) || memberships.length > 0;
}

async function padTo(start: number, minimumMs: number) {
  const remaining = minimumMs - (Date.now() - start);
  if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
}

export async function handleRequestLink(request: Request, deps: RetailDeps): Promise<Response> {
  if (!portalOpen(deps)) return notFound();
  if (!sameOrigin(request, deps.config)) return json({ ok: false, error: "forbidden" }, 403);
  const started = Date.now();
  const body = await readJson(request, 2048);
  const read = new FieldReader(body ?? {});
  const email = read.email("email");
  if (!body || !email) return json({ ok: false, error: "invalid", errors: read.errors }, 400);

  const now = deps.now();
  const allowed =
    (await allowRequest(deps.db, RATE_RULES.signInPerIp, clientIp(request), now)) &&
    (await allowRequest(deps.db, RATE_RULES.signInPerEmail, email.normalized, now));
  if (!allowed) return tooMany();

  try {
    if (await eligibleForSignIn(deps, email.normalized)) {
      await issueSignInLink(deps, email.normalized, "sign-in", safeNext(body.next));
    }
  } catch {
    console.error("Sign-in link request failed");
  }
  await padTo(started, deps.config.production ? 1500 : 0);
  return json({ ok: true, message: NEUTRAL_SIGN_IN_MESSAGE }, 200, {
    "Set-Cookie": cookieHeader(SIGNIN_EMAIL_COOKIE, email.normalized, deps.config, {
      maxAge: SIGN_IN_LINK_TTL_MINUTES * 60,
    }),
  });
}

export const SIGN_IN_ERRORS = {
  invalid: "This sign-in link is invalid, expired or already used. Request a new one.",
  mismatch: "That email doesn't match this sign-in link. Use the address the link was sent to.",
  provider: "We couldn't finish signing you in. Request a new link and try again.",
} as const;

export async function handleCompleteSignIn(request: Request, deps: RetailDeps): Promise<Response> {
  if (!portalOpen(deps) || !deps.identity) return notFound();
  if (!sameOrigin(request, deps.config)) return json({ ok: false, error: "forbidden" }, 403);
  const body = await readJson(request, 4096);
  const read = new FieldReader(body ?? {});
  const email = read.email("email");
  if (!body || !email) return json({ ok: false, error: "invalid", errors: read.errors }, 400);
  const code = typeof body.code === "string" && /^[A-Za-z0-9_-]{8,512}$/.test(body.code) ? body.code : null;
  if (!code) return json({ ok: false, error: "invalid-link", message: SIGN_IN_ERRORS.invalid }, 400);

  const now = deps.now();
  if (!(await allowRequest(deps.db, RATE_RULES.completePerIp, clientIp(request), now))) return tooMany();

  const linkId = sha256(`signin:${code}`);
  const consumed = await deps.db.runTransaction(async (tx) => {
    const record = await tx.get<SignInLinkRecord>(COLLECTIONS.signInLinks, linkId);
    if (!record || record.usedAt || record.expiresAt <= now) return "invalid" as const;
    if (record.emailNormalized !== email.normalized) return "mismatch" as const;
    tx.update(COLLECTIONS.signInLinks, linkId, { usedAt: now });
    return "ok" as const;
  });
  if (consumed !== "ok") {
    return json(
      {
        ok: false,
        error: consumed === "mismatch" ? "email-mismatch" : "invalid-link",
        message: SIGN_IN_ERRORS[consumed],
      },
      400,
    );
  }

  let session: Awaited<ReturnType<typeof deps.identity.createSession>>;
  try {
    const idToken = await deps.identity.completeSignIn(email.normalized, code);
    session = await deps.identity.createSession(idToken);
  } catch (error) {
    const reason = error instanceof IdentityError ? error.reason : "provider";
    const message =
      reason === "email-mismatch"
        ? SIGN_IN_ERRORS.mismatch
        : reason === "invalid-link"
          ? SIGN_IN_ERRORS.invalid
          : SIGN_IN_ERRORS.provider;
    return json({ ok: false, error: reason, message }, 400);
  }
  if (session.identity.email !== email.normalized || !session.identity.emailVerified) {
    return json({ ok: false, error: "email-mismatch", message: SIGN_IN_ERRORS.mismatch }, 400);
  }

  const pendingInvite = readCookie(request, INVITE_COOKIE);
  const redirect =
    typeof body.next === "string" && body.next
      ? safeNext(body.next)
      : pendingInvite && isTokenShape(pendingInvite)
        ? "/retailers/accept"
        : safeNext(null);
  const headers = new Headers({ "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" });
  headers.append(
    "Set-Cookie",
    cookieHeader(SESSION_COOKIE, session.cookie, deps.config, { maxAge: SESSION_TTL_MS / 1000 }),
  );
  headers.append(
    "Set-Cookie",
    cookieHeader(HINT_COOKIE, "1", deps.config, { maxAge: SESSION_TTL_MS / 1000, httpOnly: false }),
  );
  headers.append("Set-Cookie", clearCookieHeader(SIGNIN_EMAIL_COOKIE, deps.config));
  headers.append("Set-Cookie", clearCookieHeader(BUSINESS_COOKIE, deps.config));
  return Response.json({ ok: true, redirect }, { status: 200, headers });
}

export async function handleSignOut(request: Request, deps: RetailDeps): Promise<Response> {
  if (!sameOrigin(request, deps.config)) return json({ ok: false, error: "forbidden" }, 403);
  const cookie = readCookie(request, SESSION_COOKIE);
  if (cookie && deps.identity) {
    const identity = await deps.identity.verifySession(cookie).catch(() => null);
    if (identity) await deps.identity.revokeSessions(identity.uid).catch(() => undefined);
  }
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  for (const name of [SESSION_COOKIE, HINT_COOKIE, BUSINESS_COOKIE, INVITE_COOKIE, SIGNIN_EMAIL_COOKIE]) {
    headers.append("Set-Cookie", clearCookieHeader(name, deps.config));
  }
  return Response.json({ ok: true, redirect: "/retailers/sign-in?signed-out=1" }, { status: 200, headers });
}

export type InvitationLookup =
  | { state: "invalid" }
  | { state: Exclude<InvitationState, "pending">; businessName: string }
  | { state: "pending"; id: string; invitation: RetailInvitation; businessName: string; businessActive: boolean };

export async function lookupInvitation(deps: RetailDeps, token: string | null | undefined): Promise<InvitationLookup> {
  if (!isTokenShape(token)) return { state: "invalid" };
  const docs = await deps.db.query<RetailInvitation>(COLLECTIONS.invitations, {
    where: [["tokenDigest", "==", sha256(token)]],
    limit: 1,
  });
  const doc = docs[0];
  if (!doc) return { state: "invalid" };
  const business = await deps.db.get<RetailBusiness>(COLLECTIONS.businesses, doc.data.businessId);
  const businessName = business?.name ?? "your business";
  const state = invitationState(doc.data, deps.now());
  if (state !== "pending") return { state, businessName };
  return { state, id: doc.id, invitation: doc.data, businessName, businessActive: business?.status === "active" };
}

/** Starts sign-in for the invited address only. A forwarded link cannot redirect the email. */
export async function handleInvitationContinue(request: Request, deps: RetailDeps): Promise<Response> {
  if (!portalOpen(deps)) return notFound();
  if (!sameOrigin(request, deps.config)) return json({ ok: false, error: "forbidden" }, 403);
  const body = await readJson(request, 2048);
  const token = body?.token;
  const now = deps.now();
  if (!(await allowRequest(deps.db, RATE_RULES.signInPerIp, clientIp(request), now))) return tooMany();
  const lookup = await lookupInvitation(deps, typeof token === "string" ? token : null);
  if (lookup.state !== "pending" || !lookup.businessActive || !isTokenShape(token)) {
    return json({ ok: false, error: "invitation-unavailable", state: lookup.state }, 400);
  }
  if (!(await allowRequest(deps.db, RATE_RULES.signInPerEmail, lookup.invitation.emailNormalized, now)))
    return tooMany();
  try {
    await issueSignInLink(deps, lookup.invitation.emailNormalized, "invitation", `/retailers/accept?token=${token}`);
  } catch {
    return json(
      { ok: false, error: "unavailable", message: "We couldn't send a sign-in link. Try again in a few minutes." },
      503,
    );
  }
  const maxAge = Math.max(60, Math.floor((lookup.invitation.expiresAt.getTime() - now.getTime()) / 1000));
  return json(
    {
      ok: true,
      message: `We sent a sign-in link to ${maskEmail(lookup.invitation.emailNormalized)}. Open it on any device to continue.`,
    },
    200,
    { "Set-Cookie": cookieHeader(INVITE_COOKIE, token, deps.config, { maxAge }) },
  );
}

export type AcceptOutcome =
  | { ok: true; businessId: string }
  | {
      ok: false;
      reason: "invalid" | "expired" | "revoked" | "accepted" | "mismatch" | "business-inactive" | "suspended";
    };

export async function acceptInvitation(
  deps: RetailDeps,
  viewer: { uid: string; email: string },
  invitationId: string,
): Promise<AcceptOutcome> {
  const now = deps.now();
  return deps.db.runTransaction(async (tx) => {
    const invitation = await tx.get<RetailInvitation>(COLLECTIONS.invitations, invitationId);
    if (!invitation) return { ok: false, reason: "invalid" } as const;
    const business = await tx.get<RetailBusiness>(COLLECTIONS.businesses, invitation.businessId);
    const id = membershipId(viewer.uid, invitation.businessId);
    const existing = await tx.get<RetailMembership>(COLLECTIONS.memberships, id);
    const state = invitationState(invitation, now);
    if (state !== "pending") return { ok: false, reason: state } as const;
    if (invitation.emailNormalized !== viewer.email) return { ok: false, reason: "mismatch" } as const;
    if (!business || business.status !== "active") return { ok: false, reason: "business-inactive" } as const;
    if (existing && existing.status !== "active") return { ok: false, reason: "suspended" } as const;

    tx.update(COLLECTIONS.invitations, invitationId, { acceptedAt: now, acceptedBy: viewer.uid });
    if (!existing) {
      const membership: RetailMembership = {
        userId: viewer.uid,
        businessId: invitation.businessId,
        email: viewer.email,
        role: "owner",
        status: "active",
        invitationId,
        acceptedAt: now,
        suspendedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      tx.create(COLLECTIONS.memberships, id, membership);
    }
    recordAudit(
      tx,
      auditEvent({ type: "partner", id: viewer.uid }, "invitation", invitationId, "invitation.accepted", now, {
        businessId: invitation.businessId,
      }),
    );
    return { ok: true, businessId: invitation.businessId } as const;
  });
}

export const ACCEPT_MESSAGES: Record<Exclude<AcceptOutcome, { ok: true }>["reason"] | "invalid", string> = {
  invalid: "This invitation link isn't valid. Check that you copied the whole link, or ask us for a new invitation.",
  expired: "This invitation has expired. Ask us for a new one and we'll send it right away.",
  revoked:
    "This invitation is no longer active, usually because a newer one was sent. Use the most recent invitation email.",
  accepted: "This invitation has already been used. Sign in to open the portal.",
  mismatch:
    "You're signed in with a different email than the one invited. Sign out, then continue with the invited address.",
  "business-inactive": "This partner account isn't active right now. Contact us and we'll help.",
  suspended: "Access for this account is paused. Contact us and we'll help.",
};

export async function handleInvitationAccept(request: Request, deps: RetailDeps): Promise<Response> {
  if (!portalOpen(deps)) return notFound();
  if (!sameOrigin(request, deps.config)) return json({ ok: false, error: "forbidden" }, 403);
  const viewer = await resolveViewer(deps, readCookie(request, SESSION_COOKIE));
  if (!viewer) return unauthorized();
  const body = await readJson(request, 2048);
  const token = typeof body?.token === "string" ? body.token : readCookie(request, INVITE_COOKIE);
  const lookup = await lookupInvitation(deps, token);
  if (lookup.state === "invalid") return json({ ok: false, error: "invalid", message: ACCEPT_MESSAGES.invalid }, 400);
  if (lookup.state !== "pending")
    return json({ ok: false, error: lookup.state, message: ACCEPT_MESSAGES[lookup.state] }, 400);

  const outcome = await acceptInvitation(deps, viewer, lookup.id);
  if (!outcome.ok)
    return json(
      { ok: false, error: outcome.reason, message: ACCEPT_MESSAGES[outcome.reason] },
      outcome.reason === "mismatch" ? 403 : 400,
    );
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  headers.append("Set-Cookie", clearCookieHeader(INVITE_COOKIE, deps.config));
  headers.append(
    "Set-Cookie",
    cookieHeader(BUSINESS_COOKIE, outcome.businessId, deps.config, { maxAge: SESSION_TTL_MS / 1000 }),
  );
  return Response.json({ ok: true, redirect: "/retailers/onboarding" }, { status: 200, headers });
}

export function invitationExpiry(now: Date): Date {
  return new Date(now.getTime() + INVITATION_TTL_HOURS * 3600_000);
}

/** Creates a fresh invitation, revoking any earlier pending one for the same business and email. */
export async function createInvitation(
  deps: RetailDeps,
  admin: { uid: string },
  args: { businessId: string; email: string; firstName: string },
): Promise<{ invitationId: string; jobId: string; delivery: string }> {
  const now = deps.now();
  const token = newSecretToken();
  const invitationId = newId();
  const jobId = await deps.db.runTransaction(async (tx) => {
    const business = await tx.get<RetailBusiness>(COLLECTIONS.businesses, args.businessId);
    if (!business || business.status !== "active") throw new Error("business-inactive");
    const earlier = await tx.query<RetailInvitation>(COLLECTIONS.invitations, {
      where: [["businessId", "==", args.businessId]],
      limit: 50,
    });
    const superseded = earlier.filter(
      (doc) => doc.data.emailNormalized === args.email && invitationState(doc.data, now) === "pending",
    );
    for (const doc of superseded) {
      tx.update(COLLECTIONS.invitations, doc.id, { revokedAt: now, revokedReason: "resent" });
    }
    const invitation: RetailInvitation = {
      businessId: args.businessId,
      emailNormalized: args.email,
      firstName: args.firstName,
      tokenDigest: sha256(token),
      expiresAt: invitationExpiry(now),
      invitedBy: admin.uid,
      createdAt: now,
      acceptedAt: null,
      acceptedBy: null,
      revokedAt: null,
      revokedReason: null,
      deliveryJobId: null,
    };
    const job = enqueueJob(tx, {
      eventId: invitationId,
      template: "invitation",
      recipient: { type: "invitation", id: invitationId },
      subject: { collection: COLLECTIONS.invitations, id: invitationId },
      now,
      retryable: false,
    });
    tx.create(COLLECTIONS.invitations, invitationId, { ...invitation, deliveryJobId: job });
    recordAudit(
      tx,
      auditEvent({ type: "admin", id: admin.uid }, "invitation", invitationId, "invitation.sent", now, {
        businessId: args.businessId,
        replaced: superseded.length,
      }),
    );
    return job;
  });
  const delivery = await deliverJob(deps, jobId, {
    secrets: { url: `${deps.config.appOrigin}/retailers/accept?token=${token}` },
  });
  return { invitationId, jobId, delivery };
}
