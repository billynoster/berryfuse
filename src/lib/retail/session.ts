import { portalReadiness } from "@/lib/retail/config";
import type { RetailDeps } from "@/lib/retail/deps";
import { COLLECTIONS, type RetailAdmin, type RetailBusiness, type RetailMembership } from "@/lib/retail/types";

export { BUSINESS_COOKIE, HINT_COOKIE, INVITE_COOKIE, SESSION_COOKIE, SIGNIN_EMAIL_COOKIE } from "@/lib/retail/cookies";

export type ActiveMembership = { id: string; membership: RetailMembership; business: RetailBusiness };

export type Viewer = {
  uid: string;
  email: string;
  isAdmin: boolean;
  memberships: ActiveMembership[];
};

export function portalOpen(deps: RetailDeps): boolean {
  return portalReadiness(deps.config).ready && deps.identity !== null;
}

export function membershipId(uid: string, businessId: string): string {
  return `${uid}__${businessId}`;
}

/** Verifies the provider session (including revocation) and loads access from the database. */
export async function resolveViewer(
  deps: RetailDeps,
  sessionCookie: string | null | undefined,
): Promise<Viewer | null> {
  if (!sessionCookie || !deps.identity || !portalOpen(deps)) return null;
  const identity = await deps.identity.verifySession(sessionCookie);
  if (!identity || !identity.emailVerified) return null;

  const [admin, memberships] = await Promise.all([
    deps.db.get<RetailAdmin>(COLLECTIONS.admins, identity.uid),
    deps.db.query<RetailMembership>(COLLECTIONS.memberships, {
      where: [
        ["userId", "==", identity.uid],
        ["status", "==", "active"],
      ],
      limit: 20,
    }),
  ]);
  const active: ActiveMembership[] = [];
  for (const doc of memberships) {
    const business = await deps.db.get<RetailBusiness>(COLLECTIONS.businesses, doc.data.businessId);
    if (business && business.status === "active") active.push({ id: doc.id, membership: doc.data, business });
  }
  return {
    uid: identity.uid,
    email: identity.email,
    isAdmin: Boolean(admin && admin.active && admin.email === identity.email),
    memberships: active.sort((a, b) => a.business.name.localeCompare(b.business.name)),
  };
}

export type PartnerContext = {
  viewer: Viewer;
  businessId: string;
  business: RetailBusiness;
  membership: RetailMembership;
};

export type PartnerResolution =
  | { kind: "ok"; ctx: PartnerContext }
  | { kind: "signed-out" }
  | { kind: "no-access"; viewer: Viewer }
  | { kind: "select"; viewer: Viewer };

/**
 * The business is always one the verified user holds an active membership in. The
 * selection cookie only chooses between those; a supplied ID is never trusted.
 */
export async function resolvePartner(
  deps: RetailDeps,
  sessionCookie: string | null | undefined,
  selectedBusiness: string | null | undefined,
): Promise<PartnerResolution> {
  const viewer = await resolveViewer(deps, sessionCookie);
  if (!viewer) return { kind: "signed-out" };
  if (viewer.memberships.length === 0) return { kind: "no-access", viewer };
  const chosen =
    viewer.memberships.length === 1
      ? viewer.memberships[0]
      : viewer.memberships.find((item) => item.membership.businessId === selectedBusiness);
  if (!chosen) return { kind: "select", viewer };
  return {
    kind: "ok",
    ctx: { viewer, businessId: chosen.membership.businessId, business: chosen.business, membership: chosen.membership },
  };
}

export async function resolveAdmin(deps: RetailDeps, sessionCookie: string | null | undefined): Promise<Viewer | null> {
  const viewer = await resolveViewer(deps, sessionCookie);
  return viewer?.isAdmin ? viewer : null;
}
