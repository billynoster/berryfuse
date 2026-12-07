import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { cloudStorageBlobStore } from "@/lib/retail/blobs";
import { identityReady, readRetailConfig } from "@/lib/retail/config";
import type { RetailDeps } from "@/lib/retail/deps";
import { firestoreRetailDb } from "@/lib/retail/firestore-db";
import { firebaseIdentityProvider } from "@/lib/retail/identity";
import { transportFromConfig } from "@/lib/retail/mailer";
import {
  BUSINESS_COOKIE,
  portalOpen,
  resolvePartner,
  resolveViewer,
  SESSION_COOKIE,
  type PartnerContext,
  type Viewer,
} from "@/lib/retail/session";

let cached: Promise<RetailDeps> | null = null;

async function build(): Promise<RetailDeps> {
  const config = readRetailConfig();
  const db = firestoreRetailDb();
  const now = () => new Date();
  const identity = identityReady(config)
    ? await firebaseIdentityProvider({ apiKey: config.firebaseWebApiKey, emulatorHost: config.authEmulatorHost })
    : null;
  const blobs = config.resourcesBucket ? await cloudStorageBlobStore(config.resourcesBucket) : null;
  return { config, db, identity, mailer: transportFromConfig(config, db, now), blobs, now };
}

/** Production wiring: Firestore + Firebase Auth via Application Default Credentials. */
export function getRetailDeps(): Promise<RetailDeps> {
  cached ??= build().catch((error) => {
    cached = null;
    throw error;
  });
  return cached;
}

/**
 * One session verification per request, shared by layouts and pages. `connection()` keeps every
 * gated page rendering per request, so configuration is read at runtime, not baked in at build.
 */
export const currentViewer = cache(async (): Promise<{ deps: RetailDeps; open: boolean; viewer: Viewer | null }> => {
  await connection();
  const deps = await getRetailDeps();
  const open = portalOpen(deps);
  if (!open) return { deps, open, viewer: null };
  const jar = await cookies();
  return { deps, open, viewer: await resolveViewer(deps, jar.get(SESSION_COOKIE)?.value) };
});

const currentPartner = cache(async () => {
  await connection();
  const deps = await getRetailDeps();
  if (!portalOpen(deps)) return { deps, resolution: null };
  const jar = await cookies();
  return {
    deps,
    resolution: await resolvePartner(deps, jar.get(SESSION_COOKIE)?.value, jar.get(BUSINESS_COOKIE)?.value),
  };
});

function signInPath(next: string): string {
  return `/retailers/sign-in?next=${encodeURIComponent(next)}`;
}

/** Portal pages: 404 while the portal is closed, sign-in when signed out, business choice when needed. */
export async function requirePartner(path: string): Promise<{ deps: RetailDeps; ctx: PartnerContext }> {
  const { deps, resolution } = await currentPartner();
  if (!resolution) notFound();
  if (resolution.kind === "signed-out") redirect(signInPath(path));
  if (resolution.kind === "no-access")
    redirect(resolution.viewer.isAdmin ? "/admin/retailers" : "/retailers/sign-in?no-access=1");
  if (resolution.kind === "select") redirect("/retailers/select-business");
  return { deps, ctx: resolution.ctx };
}

/** For layouts, which can't see the path: the partner context if access resolves, else null (the page redirects). */
export async function partnerShellContext(): Promise<PartnerContext | null> {
  const { resolution } = await currentPartner();
  return resolution?.kind === "ok" ? resolution.ctx : null;
}

/** Admin pages look missing to anyone who isn't a signed-in active admin. Admins sign in at /retailers/sign-in. */
export async function requireAdmin(): Promise<{ deps: RetailDeps; admin: Viewer }> {
  const { deps, open, viewer } = await currentViewer();
  if (!open || !viewer?.isAdmin) notFound();
  return { deps, admin: viewer };
}
