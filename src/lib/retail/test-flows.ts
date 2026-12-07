import { handleAdminAction } from "@/lib/retail/admin";
import {
  handleCompleteSignIn,
  handleInvitationAccept,
  handleInvitationContinue,
  handleRequestLink,
} from "@/lib/retail/auth";
import { handleInquiry } from "@/lib/retail/inquiries";
import { handlePortalAction } from "@/lib/retail/portal";
import {
  absorbCookies,
  inquiryPayload,
  lastEmailTo,
  linkFrom,
  newJar,
  post,
  type Jar,
  type TestDeps,
} from "@/lib/retail/test-support";
import { COLLECTIONS } from "@/lib/retail/types";

export async function grantAdmin(deps: TestDeps, email: string) {
  const uid = deps.identity.uidFor(email);
  await deps.db.set(COLLECTIONS.admins, uid, { email, active: true, grantedAt: deps.now(), grantedBy: "test" });
  return uid;
}

/** Follows the emailed sign-in link the way a browser would: GET shows a page, POST completes. */
export async function completeFromEmail(deps: TestDeps, email: string, jar: Jar = newJar(), typedEmail = email) {
  const message = lastEmailTo(deps, email);
  if (!message || message.subject !== "Your Berry Fuse sign-in link") throw new Error(`No sign-in email for ${email}`);
  const link = linkFrom(message.text, "/retailers/auth/callback");
  const response = await handleCompleteSignIn(
    post(
      "/api/retailers/auth/complete",
      { code: link.searchParams.get("code"), email: typedEmail, next: link.searchParams.get("next") ?? undefined },
      { jar },
    ),
    deps,
  );
  absorbCookies(jar, response);
  return { response, jar, body: await response.clone().json() };
}

export async function signIn(deps: TestDeps, email: string, jar: Jar = newJar()) {
  const request = await handleRequestLink(post("/api/retailers/auth/request-link", { email }, { jar }), deps);
  absorbCookies(jar, request);
  return completeFromEmail(deps, email, jar);
}

export async function admin(deps: TestDeps, jar: Jar, action: string, body: Record<string, unknown>) {
  const response = await handleAdminAction(post(`/api/admin/retailers/${action}`, body, { jar }), deps, action);
  return { status: response.status, body: await response.json() };
}

export async function portal(deps: TestDeps, jar: Jar, action: string, body: Record<string, unknown>) {
  const response = await handlePortalAction(post(`/api/retailers/portal/${action}`, body, { jar }), deps, action);
  absorbCookies(jar, response);
  return { status: response.status, body: await response.json() };
}

export async function submitInquiry(deps: TestDeps, overrides: Record<string, unknown> = {}) {
  const response = await handleInquiry(
    post("/api/retailers/inquiries", inquiryPayload(overrides), {
      ip: `198.51.100.${Math.floor(Math.random() * 200)}`,
    }),
    deps,
  );
  return (await response.json()).inquiryId as string;
}

export function invitationToken(deps: TestDeps, email: string): string {
  const message = lastEmailTo(deps, email);
  if (!message || message.subject !== "Your Berry Fuse retail invitation")
    throw new Error(`No invitation for ${email}`);
  const token = linkFrom(message.text, "/retailers/accept").searchParams.get("token");
  if (!token) throw new Error("No token");
  return token;
}

export async function continueInvitation(deps: TestDeps, token: string, jar: Jar = newJar()) {
  const response = await handleInvitationContinue(
    post("/api/retailers/invitations/continue", { token }, { jar }),
    deps,
  );
  absorbCookies(jar, response);
  return { status: response.status, body: await response.json(), jar };
}

export async function accept(deps: TestDeps, jar: Jar, token?: string) {
  const response = await handleInvitationAccept(
    post("/api/retailers/invitations/accept", token ? { token } : {}, { jar }),
    deps,
  );
  absorbCookies(jar, response);
  return { status: response.status, body: await response.json() };
}

/** Full path: inquiry → admin approval + invitation → partner sign-in via invite → acceptance. */
export async function onboardPartner(deps: TestDeps, adminJar: Jar, email: string, businessName: string) {
  const inquiryId = await submitInquiry(deps, { email, businessName });
  const approved = await admin(deps, adminJar, "inquiry.approve", {
    id: inquiryId,
    send: true,
    email,
    firstName: "Pat",
  });
  if (approved.status !== 200) throw new Error(`approve failed ${JSON.stringify(approved.body)}`);
  const token = invitationToken(deps, email);
  const jar = newJar();
  await continueInvitation(deps, token, jar);
  await completeFromEmail(deps, email, jar);
  const accepted = await accept(deps, jar, token);
  if (accepted.status !== 200) throw new Error(`accept failed ${JSON.stringify(accepted.body)}`);
  return { jar, businessId: approved.body.businessId as string, inquiryId, token };
}
