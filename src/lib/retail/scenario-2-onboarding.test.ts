import { describe, expect, it } from "vitest";
import { handleSignOut, lookupInvitation } from "@/lib/retail/auth";
import { resolvePartner, SESSION_COOKIE } from "@/lib/retail/session";
import {
  accept,
  admin,
  completeFromEmail,
  continueInvitation,
  grantAdmin,
  invitationToken,
  portal,
  signIn,
  submitInquiry,
} from "@/lib/retail/test-flows";
import { absorbCookies, createTestDeps, lastEmailTo, linkFrom, newJar, post } from "@/lib/retail/test-support";
import { COLLECTIONS, type RetailBusiness, type RetailInquiry, type RetailMembership } from "@/lib/retail/types";

describe("Scenario 2 — approve, invite, accept, onboard, sign out, return", () => {
  it("runs the full partner lifecycle", async () => {
    const deps = createTestDeps();
    await grantAdmin(deps, "billy@berryfuse.test");
    const { jar: adminJar, body: adminSignIn } = await signIn(deps, "billy@berryfuse.test");
    expect(adminSignIn).toEqual({ ok: true, redirect: "/retailers/dashboard" });

    const inquiryId = await submitInquiry(deps, { email: "owner@hillside.example", businessName: "Hillside Market" });
    expect(
      (
        await admin(deps, adminJar, "inquiry.update", {
          id: inquiryId,
          stage: "contacted",
          nextAction: "Call Tuesday",
          lastContacted: "now",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await admin(deps, adminJar, "note.create", {
          subjectType: "inquiry",
          subjectId: inquiryId,
          body: "Lovely shop",
        })
      ).status,
    ).toBe(200);

    const approved = await admin(deps, adminJar, "inquiry.approve", {
      id: inquiryId,
      send: true,
      email: "owner@hillside.example",
      firstName: "Ada",
    });
    expect(approved.status).toBe(200);
    expect(approved.body.invitation.delivery).toBe("sent");
    const businessId = approved.body.businessId as string;
    const again = await admin(deps, adminJar, "inquiry.approve", { id: inquiryId, send: false });
    expect(again.body.businessId).toBe(businessId);
    expect(deps.db.all(COLLECTIONS.businesses)).toHaveLength(1);
    const business = await deps.db.get<RetailBusiness>(COLLECTIONS.businesses, businessId);
    expect(business).toMatchObject({
      name: "Hillside Market",
      status: "active",
      stockistStatus: "none",
      onboardingStep: "contact",
    });
    expect((await deps.db.get<RetailInquiry>(COLLECTIONS.inquiries, inquiryId))?.stage).toBe("approved");

    const invite = lastEmailTo(deps, "owner@hillside.example");
    expect(invite.subject).toBe("Your Berry Fuse retail invitation");
    expect(invite.text).toContain("Hi Ada, we'd love to welcome Hillside Market to our retail partner portal.");
    const token = invitationToken(deps, "owner@hillside.example");
    expect(deps.db.all<{ tokenDigest: string }>(COLLECTIONS.invitations)[0].data.tokenDigest).not.toContain(token);

    const partnerJar = newJar();
    const started = await continueInvitation(deps, token, partnerJar);
    expect(started.status).toBe(200);
    expect(started.body.message).toContain("o••••@hillside.example");
    const signedIn = await completeFromEmail(deps, "owner@hillside.example", partnerJar);
    expect(signedIn.body.redirect).toBe(`/retailers/accept?token=${token}`);
    const accepted = await accept(deps, partnerJar, token);
    expect(accepted).toEqual({ status: 200, body: { ok: true, redirect: "/retailers/onboarding" } });
    expect(deps.db.all<RetailMembership>(COLLECTIONS.memberships).map((doc) => doc.data)).toEqual([
      expect.objectContaining({ businessId, email: "owner@hillside.example", role: "owner", status: "active" }),
    ]);

    expect(
      (
        await portal(deps, partnerJar, "onboarding.save", {
          step: "contact",
          firstName: "Ada",
          lastName: "Lovelace",
          email: "orders@hillside.example",
          phone: "615-555-0101",
        })
      ).body,
    ).toEqual({ ok: true, next: "location" });
    expect(
      (
        await portal(deps, partnerJar, "onboarding.save", {
          step: "location",
          name: "Main Street",
          street: "1 Main St",
          city: "Franklin",
          state: "TN",
          zip: "37064",
        })
      ).body,
    ).toEqual({ ok: true, next: "flavors" });
    expect(
      (
        await portal(deps, partnerJar, "onboarding.save", {
          step: "flavors",
          flavorIds: ["blueberry-lemon"],
          openingQuantity: "unsure",
        })
      ).body,
    ).toEqual({ ok: true, next: "done" });
    const onboarded = await deps.db.get<RetailBusiness>(COLLECTIONS.businesses, businessId);
    expect(onboarded).toMatchObject({
      onboardingStep: "done",
      flavorIds: ["blueberry-lemon"],
      contact: { email: "orders@hillside.example" },
    });
    expect(onboarded?.onboardingCompletedAt).toEqual(deps.clock.now);
    const membership = deps.db.all<RetailMembership>(COLLECTIONS.memberships)[0].data;
    expect(membership.email).toBe("owner@hillside.example");

    const oldSession = partnerJar.get(SESSION_COOKIE);
    const out = await handleSignOut(post("/api/retailers/auth/sign-out", {}, { jar: partnerJar }), deps);
    absorbCookies(partnerJar, out);
    expect(partnerJar.has(SESSION_COOKIE)).toBe(false);
    expect((await resolvePartner(deps, oldSession, null)).kind).toBe("signed-out");

    deps.clock.advance(3 * 86_400_000);
    const back = await signIn(deps, "owner@hillside.example");
    expect(back.body.redirect).toBe("/retailers/dashboard");
    const resolved = await resolvePartner(deps, back.jar.get(SESSION_COOKIE), null);
    expect(resolved.kind === "ok" && resolved.ctx.businessId).toBe(businessId);
  });

  it("lets an invited partner finish on a different device", async () => {
    const deps = createTestDeps();
    await grantAdmin(deps, "billy@berryfuse.test");
    const { jar: adminJar } = await signIn(deps, "billy@berryfuse.test");
    const inquiryId = await submitInquiry(deps, { email: "cafe@example.com" });
    await admin(deps, adminJar, "inquiry.approve", {
      id: inquiryId,
      send: true,
      email: "cafe@example.com",
      firstName: "Sam",
    });
    const token = invitationToken(deps, "cafe@example.com");
    await continueInvitation(deps, token, newJar());
    const phone = newJar();
    const signedIn = await completeFromEmail(deps, "cafe@example.com", phone);
    expect(signedIn.body.redirect).toBe(`/retailers/accept?token=${token}`);
    expect((await accept(deps, phone, token)).status).toBe(200);
  });

  it("admin can approve without sending, then send later", async () => {
    const deps = createTestDeps();
    await grantAdmin(deps, "billy@berryfuse.test");
    const { jar } = await signIn(deps, "billy@berryfuse.test");
    const inquiryId = await submitInquiry(deps, { email: "later@example.com" });
    const approved = await admin(deps, jar, "inquiry.approve", { id: inquiryId, send: false });
    expect(approved.body.invitation).toBeNull();
    expect(deps.mailer.sent.filter((m) => m.to === "later@example.com").map((m) => m.subject)).toEqual([
      "Thanks for your interest in Berry Fuse™!",
    ]);
    const sent = await admin(deps, jar, "invitation.send", {
      businessId: approved.body.businessId,
      email: "later@example.com",
      firstName: "Lee",
    });
    expect(sent.status).toBe(200);
    const lookup = await lookupInvitation(deps, invitationToken(deps, "later@example.com"));
    expect(lookup.state).toBe("pending");
    expect(linkFrom(lastEmailTo(deps, "later@example.com").text, "/retailers/accept").pathname).toBe(
      "/retailers/accept",
    );
  });
});
