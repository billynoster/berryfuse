import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { handleCompleteSignIn, handleRequestLink, lookupInvitation, NEUTRAL_SIGN_IN_MESSAGE } from "@/lib/retail/auth";
import { safeNext } from "@/lib/retail/http";
import { resolvePartner, SESSION_COOKIE } from "@/lib/retail/session";
import {
  accept,
  admin,
  completeFromEmail,
  continueInvitation,
  grantAdmin,
  invitationToken,
  onboardPartner,
  portal,
  signIn,
  submitInquiry,
} from "@/lib/retail/test-flows";
import { absorbCookies, createTestDeps, lastEmailTo, linkFrom, newJar, post } from "@/lib/retail/test-support";
import { COLLECTIONS, type RetailInvitation, type RetailMembership } from "@/lib/retail/types";

async function setup() {
  const deps = createTestDeps();
  await grantAdmin(deps, "billy@berryfuse.test");
  const { jar: adminJar } = await signIn(deps, "billy@berryfuse.test");
  const inquiryId = await submitInquiry(deps, { email: "owner@shop.example" });
  const approved = await admin(deps, adminJar, "inquiry.approve", {
    id: inquiryId,
    send: true,
    email: "owner@shop.example",
    firstName: "Jo",
  });
  return {
    deps,
    adminJar,
    businessId: approved.body.businessId as string,
    token: invitationToken(deps, "owner@shop.example"),
  };
}

async function signedInAsInvitee(deps: Awaited<ReturnType<typeof setup>>["deps"], token: string) {
  const jar = newJar();
  await continueInvitation(deps, token, jar);
  await completeFromEmail(deps, "owner@shop.example", jar);
  return jar;
}

describe("Scenario 3 — invitation and session rejections", () => {
  it("rejects expired invitations after 72 hours", async () => {
    const { deps, token } = await setup();
    const jar = await signedInAsInvitee(deps, token);
    deps.clock.advance(72 * 3600_000 + 1);
    expect((await lookupInvitation(deps, token)).state).toBe("expired");
    const result = await accept(deps, jar, token);
    expect(result.status).toBe(400);
    expect(result.body.error).toBe("expired");
    expect(deps.db.all(COLLECTIONS.memberships)).toHaveLength(0);
  });

  it("rejects revoked invitations and invalidates older ones on resend", async () => {
    const { deps, adminJar, businessId, token } = await setup();
    await admin(deps, adminJar, "invitation.send", { businessId, email: "owner@shop.example", firstName: "Jo" });
    const fresh = invitationToken(deps, "owner@shop.example");
    expect(fresh).not.toBe(token);
    expect((await lookupInvitation(deps, token)).state).toBe("revoked");
    expect((await continueInvitation(deps, token)).status).toBe(400);

    const jar = await signedInAsInvitee(deps, fresh);
    const freshLookup = await lookupInvitation(deps, fresh);
    if (freshLookup.state !== "pending") throw new Error("expected pending");
    expect((await admin(deps, adminJar, "invitation.revoke", { id: freshLookup.id })).status).toBe(200);
    expect((await accept(deps, jar, fresh)).body.error).toBe("revoked");
    expect((await accept(deps, jar, token)).body.error).toBe("revoked");
    expect(deps.db.all(COLLECTIONS.memberships)).toHaveLength(0);
  });

  it("rejects replayed invitations and replayed or expired sign-in links", async () => {
    const { deps, token } = await setup();
    const jar = newJar();
    await continueInvitation(deps, token, jar);
    const signInEmail = lastEmailTo(deps, "owner@shop.example");
    const link = linkFrom(signInEmail.text, "/retailers/auth/callback");
    await completeFromEmail(deps, "owner@shop.example", jar);
    expect((await accept(deps, jar, token)).status).toBe(200);
    expect((await accept(deps, jar, token)).body.error).toBe("accepted");
    expect(deps.db.all(COLLECTIONS.memberships)).toHaveLength(1);

    const replay = await handleCompleteSignIn(
      post("/api/retailers/auth/complete", { code: link.searchParams.get("code"), email: "owner@shop.example" }),
      deps,
    );
    expect(replay.status).toBe(400);
    expect((await replay.json()).error).toBe("invalid-link");

    await handleRequestLink(post("/api/retailers/auth/request-link", { email: "owner@shop.example" }), deps);
    deps.clock.advance(31 * 60_000);
    const late = await completeFromEmail(deps, "owner@shop.example");
    expect(late.response.status).toBe(400);
  });

  it("rejects a mismatched signed-in account and anonymous acceptance", async () => {
    const { deps, adminJar, token } = await setup();
    const anonymous = await accept(deps, newJar(), token);
    expect(anonymous.status).toBe(401);
    const wrong = await accept(deps, adminJar, token);
    expect(wrong.status).toBe(403);
    expect(wrong.body.error).toBe("mismatch");
    expect((await lookupInvitation(deps, token)).state).toBe("pending");
  });

  it("requires the provider-verified email even on a forwarded link", async () => {
    const { deps, token } = await setup();
    const forwarded = newJar();
    await continueInvitation(deps, token, forwarded);
    expect(lastEmailTo(deps, "owner@shop.example").subject).toBe("Your Berry Fuse sign-in link");
    expect(deps.mailer.sent.some((message) => message.to === "friend@example.com")).toBe(false);
    const typedOther = await completeFromEmail(deps, "owner@shop.example", forwarded, "friend@example.com");
    expect(typedOther.response.status).toBe(400);
    expect(typedOther.body.error).toBe("email-mismatch");
  });

  it("redeems concurrently exactly once", async () => {
    const { deps, token } = await setup();
    const jar = await signedInAsInvitee(deps, token);
    const results = await Promise.all([accept(deps, jar, token), accept(deps, jar, token), accept(deps, jar, token)]);
    expect(results.filter((result) => result.status === 200)).toHaveLength(1);
    expect(deps.db.all(COLLECTIONS.memberships)).toHaveLength(1);
    expect(deps.db.all<RetailInvitation>(COLLECTIONS.invitations)[0].data.acceptedAt).not.toBeNull();
  });

  it("treats link-scanner GETs as read-only", async () => {
    const { deps, token } = await setup();
    for (let i = 0; i < 3; i += 1) expect((await lookupInvitation(deps, token)).state).toBe("pending");
    const completeRoute = readFileSync(
      new URL("../../app/api/retailers/auth/complete/route.ts", import.meta.url),
      "utf8",
    );
    const acceptRoute = readFileSync(
      new URL("../../app/api/retailers/invitations/accept/route.ts", import.meta.url),
      "utf8",
    );
    expect(completeRoute).not.toMatch(/export async function GET/);
    expect(acceptRoute).not.toMatch(/export async function GET/);
    const callbackPage = readFileSync(new URL("../../app/retailers/auth/callback/page.tsx", import.meta.url), "utf8");
    expect(callbackPage).not.toMatch(/completeSignIn|createSession|handleCompleteSignIn/);
    expect(deps.db.all(COLLECTIONS.memberships)).toHaveLength(0);
  });

  it("ignores unsafe redirects", async () => {
    expect(safeNext("//evil.example/x")).toBe("/retailers/dashboard");
    expect(safeNext("https://evil.example")).toBe("/retailers/dashboard");
    expect(safeNext("/\\evil.example")).toBe("/retailers/dashboard");
    expect(safeNext("/flavors")).toBe("/retailers/dashboard");
    expect(safeNext("/retailers/auth/callback?code=x")).toBe("/retailers/dashboard");
    expect(safeNext("/retailers/samples")).toBe("/retailers/samples");
    expect(safeNext("/admin/retailers/inquiries/abc")).toBe("/admin/retailers/inquiries/abc");

    const deps = createTestDeps();
    await grantAdmin(deps, "billy@berryfuse.test");
    await handleRequestLink(
      post("/api/retailers/auth/request-link", { email: "billy@berryfuse.test", next: "https://evil.example" }),
      deps,
    );
    const link = linkFrom(lastEmailTo(deps, "billy@berryfuse.test").text, "/retailers/auth/callback");
    expect(link.searchParams.get("next")).toBe("/retailers/dashboard");
    const response = await handleCompleteSignIn(
      post("/api/retailers/auth/complete", {
        code: link.searchParams.get("code"),
        email: "billy@berryfuse.test",
        next: "//evil.example",
      }),
      deps,
    );
    expect((await response.json()).redirect).toBe("/retailers/dashboard");
  });

  it("answers unknown emails exactly like partners and sends nothing", async () => {
    const { deps } = await setup();
    const sentBefore = deps.mailer.sent.length;
    const unknown = await handleRequestLink(
      post("/api/retailers/auth/request-link", { email: "nobody@example.com" }),
      deps,
    );
    const unknownBody = await unknown.json();
    expect(unknown.status).toBe(200);
    expect(unknownBody).toEqual({ ok: true, message: NEUTRAL_SIGN_IN_MESSAGE });
    expect(deps.mailer.sent.length).toBe(sentBefore);

    const inquirer = await handleRequestLink(
      post("/api/retailers/auth/request-link", { email: "owner@shop.example" }, { ip: "192.0.2.9" }),
      deps,
    );
    expect(await inquirer.json()).toEqual(unknownBody);
    expect(deps.mailer.sent.length).toBe(sentBefore);
  });

  it("rate-limits sign-in link requests", async () => {
    const deps = createTestDeps();
    const statuses: number[] = [];
    for (let i = 0; i < 5; i += 1) {
      statuses.push(
        (await handleRequestLink(post("/api/retailers/auth/request-link", { email: "x@example.com" }), deps)).status,
      );
    }
    expect(statuses).toEqual([200, 200, 200, 429, 429]);
  });

  it("cuts off a suspended membership's active session immediately", async () => {
    const deps = createTestDeps();
    await grantAdmin(deps, "billy@berryfuse.test");
    const { jar: adminJar } = await signIn(deps, "billy@berryfuse.test");
    const partner = await onboardPartner(deps, adminJar, "owner@shop.example", "Shop");
    expect((await portal(deps, partner.jar, "preferences.update", { flavorIds: [] })).status).toBe(200);

    const [membership] = deps.db.all<RetailMembership>(COLLECTIONS.memberships);
    expect((await admin(deps, adminJar, "membership.suspend", { id: membership.id })).status).toBe(200);
    expect((await portal(deps, partner.jar, "preferences.update", { flavorIds: [] })).status).toBe(403);
    expect((await resolvePartner(deps, partner.jar.get(SESSION_COOKIE), null)).kind).toBe("no-access");
    const sentBefore = deps.mailer.sent.length;
    const relink = await handleRequestLink(
      post("/api/retailers/auth/request-link", { email: "owner@shop.example" }, { ip: "192.0.2.50" }),
      deps,
    );
    expect(relink.status).toBe(200);
    expect(deps.mailer.sent.length).toBe(sentBefore);

    expect((await admin(deps, adminJar, "membership.reactivate", { id: membership.id })).status).toBe(200);
    expect((await portal(deps, partner.jar, "preferences.update", { flavorIds: [] })).status).toBe(200);
    expect(
      (await admin(deps, adminJar, "business.update", { id: partner.businessId, status: "suspended" })).status,
    ).toBe(200);
    expect((await portal(deps, partner.jar, "preferences.update", { flavorIds: [] })).status).toBe(403);
  });

  it("rejects invitations for suspended businesses and bad tokens", async () => {
    const { deps, adminJar, businessId, token } = await setup();
    await admin(deps, adminJar, "business.update", { id: businessId, status: "suspended" });
    expect((await continueInvitation(deps, token)).status).toBe(400);
    expect((await lookupInvitation(deps, "short")).state).toBe("invalid");
    expect((await lookupInvitation(deps, "A".repeat(43))).state).toBe("invalid");
    const jar = newJar();
    const out = await accept(deps, jar, "A".repeat(43));
    absorbCookies(jar, new Response());
    expect(out.status).toBe(401);
  });
});
