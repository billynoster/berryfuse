import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { handleAdminAction, handleResourceUpload } from "@/lib/retail/admin";
import { handlePortalAction } from "@/lib/retail/portal";
import {
  handleExport,
  handleResourceDownload,
  partnerLocations,
  partnerSamples,
  partnerSupport,
  publishedAnnouncements,
} from "@/lib/retail/queries";
import { BUSINESS_COOKIE, resolvePartner, SESSION_COOKIE } from "@/lib/retail/session";
import { admin, grantAdmin, onboardPartner, portal, signIn } from "@/lib/retail/test-flows";
import { createTestDeps, get, idempotencyKey, newJar, post } from "@/lib/retail/test-support";
import { COLLECTIONS, type RetailBusiness, type RetailLocation } from "@/lib/retail/types";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);

async function twoBusinesses() {
  const deps = createTestDeps();
  await grantAdmin(deps, "billy@berryfuse.test");
  const { jar: adminJar } = await signIn(deps, "billy@berryfuse.test");
  const a = await onboardPartner(deps, adminJar, "a@alpha.example", "Alpha Grocery");
  const b = await onboardPartner(deps, adminJar, "b@beta.example", "Beta Café");
  const loc = { name: "Beta Main", street: "2 Oak St", city: "Nashville", state: "TN", zip: "37203" };
  const bLocation = (await portal(deps, b.jar, "locations.create", loc)).body.id as string;
  const bSample = (
    await portal(deps, b.jar, "samples.create", {
      idempotencyKey: idempotencyKey(),
      locationId: bLocation,
      flavorIds: ["blueberry-lemon"],
      recipientName: "Bea",
      recipientEmail: "b@beta.example",
      addressConfirmed: true,
    })
  ).body.id as string;
  await portal(deps, b.jar, "support.create", {
    idempotencyKey: idempotencyKey(),
    subject: "Beta question",
    body: "Private to Beta",
  });
  return { deps, adminJar, a, b, bLocation, bSample };
}

async function upload(
  deps: ReturnType<typeof createTestDeps>,
  jar: ReturnType<typeof newJar>,
  bytes: Uint8Array,
  name = "lineup.png",
) {
  const form = new FormData();
  form.set("title", "Lineup");
  form.set("kind", "product-imagery");
  form.set("usage", "Shelf talkers and social posts only.");
  form.set("isConcept", "true");
  form.set("file", new File([Buffer.from(bytes)], name));
  const headers = new Headers({
    Origin: "http://localhost:3000",
    Cookie: [...jar].map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("; "),
  });
  const response = await handleResourceUpload(
    new Request("http://localhost:3000/api/admin/retailers/resources/upload", { method: "POST", headers, body: form }),
    deps,
  );
  return { status: response.status, body: await response.json() };
}

describe("Scenario 4 — tenant isolation and role boundaries", () => {
  it("keeps business A out of business B's records", async () => {
    const { deps, a, b, bLocation, bSample } = await twoBusinesses();
    const before = await deps.db.get<RetailLocation>(COLLECTIONS.locations, bLocation);

    expect(
      (
        await portal(deps, a.jar, "locations.update", {
          id: bLocation,
          name: "Hijacked",
          street: "x",
          city: "x",
          state: "TN",
          zip: "37203",
        })
      ).status,
    ).toBe(404);
    expect((await portal(deps, a.jar, "locations.archive", { id: bLocation, archived: true })).status).toBe(404);
    expect((await portal(deps, a.jar, "samples.cancel", { id: bSample })).status).toBe(404);
    const steal = await portal(deps, a.jar, "samples.create", {
      idempotencyKey: idempotencyKey(),
      locationId: bLocation,
      flavorIds: ["blueberry-lemon"],
      recipientName: "Al",
      recipientEmail: "a@alpha.example",
      addressConfirmed: true,
    });
    expect(steal.status).toBe(400);
    expect(steal.body.errors.locationId).toBeDefined();
    expect(await deps.db.get(COLLECTIONS.locations, bLocation)).toEqual(before);
    expect((await deps.db.get<{ status: string }>(COLLECTIONS.samples, bSample))?.status).toBe("requested");

    expect((await portal(deps, a.jar, "business.select", { businessId: b.businessId })).status).toBe(404);
    a.jar.set(BUSINESS_COOKIE, b.businessId);
    await portal(deps, a.jar, "settings.update", {
      name: "Alpha Grocery",
      type: "grocery",
      city: "Franklin",
      state: "TN",
      zip: "37064",
      firstName: "A",
      lastName: "A",
      email: "a@alpha.example",
      contactByEmail: true,
      contactByPhone: false,
    });
    expect((await deps.db.get<RetailBusiness>(COLLECTIONS.businesses, b.businessId))?.name).toBe("Beta Café");
    expect((await deps.db.get<RetailBusiness>(COLLECTIONS.businesses, a.businessId))?.type).toBe("grocery");
    const resolved = await resolvePartner(deps, a.jar.get(SESSION_COOKIE), b.businessId);
    expect(resolved.kind === "ok" && resolved.ctx.businessId).toBe(a.businessId);

    expect(await partnerLocations(deps, a.businessId)).toEqual([]);
    expect(await partnerSamples(deps, a.businessId)).toEqual([]);
    expect(await partnerSupport(deps, a.businessId)).toEqual([]);
    expect((await partnerSupport(deps, b.businessId)).map((doc) => doc.data.subject)).toEqual(["Beta question"]);
  });

  it("denies anonymous callers and partners every admin operation", async () => {
    const { deps, a, b } = await twoBusinesses();
    for (const action of [
      "preferences.update",
      "locations.create",
      "samples.create",
      "support.create",
      "settings.update",
    ]) {
      const response = await handlePortalAction(post(`/api/retailers/portal/${action}`, {}), deps, action);
      expect(response.status).toBe(401);
    }
    const adminCalls: [string, Record<string, unknown>][] = [
      ["inquiry.update", { id: b.inquiryId, stage: "declined" }],
      ["note.create", { subjectType: "business", subjectId: b.businessId, body: "x" }],
      ["inquiry.approve", { id: b.inquiryId, send: false }],
      ["membership.suspend", { id: "anything" }],
      ["announcement.create", { title: "x", body: "y" }],
      ["sample.transition", { id: "x", status: "approved" }],
      ["jobs.run", {}],
    ];
    for (const [action, body] of adminCalls) {
      expect((await handleAdminAction(post(`/api/admin/retailers/${action}`, body), deps, action)).status).toBe(404);
      expect(
        (await handleAdminAction(post(`/api/admin/retailers/${action}`, body, { jar: a.jar }), deps, action)).status,
      ).toBe(404);
    }
    expect((await handleExport(get("/api/admin/retailers/export", a.jar), deps)).status).toBe(404);
    expect((await upload(deps, a.jar, PNG)).status).toBe(404);
    expect(deps.db.all(COLLECTIONS.notes)).toHaveLength(0);
    expect(deps.db.all(COLLECTIONS.announcements)).toHaveLength(0);
  });

  it("hides drafts and archived content from partners", async () => {
    const { deps, adminJar, a } = await twoBusinesses();
    const uploaded = await upload(deps, adminJar, PNG);
    expect(uploaded.status).toBe(200);
    const id = uploaded.body.id as string;
    expect((await handleResourceDownload(get(`/api/retailers/resources/${id}`, a.jar), deps, id)).status).toBe(404);
    expect((await handleResourceDownload(get(`/api/retailers/resources/${id}`), deps, id)).status).toBe(401);
    expect((await handleResourceDownload(get(`/api/retailers/resources/${id}`, adminJar), deps, id)).status).toBe(200);

    const draft = await admin(deps, adminJar, "announcement.create", { title: "Draft", body: "Not yet" });
    expect(await publishedAnnouncements(deps)).toEqual([]);
    await admin(deps, adminJar, "announcement.publish", { id: draft.body.id });
    expect((await publishedAnnouncements(deps)).map((doc) => doc.data.title)).toEqual(["Draft"]);
    await admin(deps, adminJar, "announcement.archive", { id: draft.body.id });
    expect(await publishedAnnouncements(deps)).toEqual([]);
  });

  it("keeps Firestore and Storage closed to direct client access", () => {
    const firestoreRules = readFileSync(new URL("../../../firestore.rules", import.meta.url), "utf8");
    const storageRules = readFileSync(new URL("../../../storage.rules", import.meta.url), "utf8");
    for (const rules of [firestoreRules, storageRules]) {
      const allows = rules.split("\n").filter((line) => /^\s*allow\b/.test(line));
      expect(allows).toEqual(["      allow read, write: if false;"]);
    }
    const firebaseJson = JSON.parse(readFileSync(new URL("../../../firebase.json", import.meta.url), "utf8"));
    expect(firebaseJson.storage.rules).toBe("storage.rules");
  });
});
