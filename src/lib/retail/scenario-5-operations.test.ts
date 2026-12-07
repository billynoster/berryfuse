import { describe, expect, it } from "vitest";
import { handleResourceUpload } from "@/lib/retail/admin";
import { checkResourceFile } from "@/lib/retail/blobs";
import {
  computeMetrics,
  csvCell,
  handleResourceDownload,
  inquiriesCsv,
  loadInquiries,
  partnerLocations,
  partnerSamples,
  publishedResources,
} from "@/lib/retail/queries";
import { admin, grantAdmin, onboardPartner, portal, signIn, submitInquiry } from "@/lib/retail/test-flows";
import { createTestDeps, FOUNDER, get, idempotencyKey, lastEmailTo, type Jar } from "@/lib/retail/test-support";
import { COLLECTIONS, type NotificationJob, type RetailBusiness, type RetailSampleRequest } from "@/lib/retail/types";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 73, 72, 68, 82]);

async function setup() {
  const deps = createTestDeps();
  await grantAdmin(deps, "billy@berryfuse.test");
  const { jar: adminJar } = await signIn(deps, "billy@berryfuse.test");
  const partner = await onboardPartner(deps, adminJar, "owner@grove.example", "Grove Deli");
  return { deps, adminJar, partner };
}

async function upload(
  deps: ReturnType<typeof createTestDeps>,
  jar: Jar,
  bytes: Uint8Array,
  name: string,
  extra: Record<string, string> = {},
) {
  const form = new FormData();
  form.set("title", "Six-can lineup");
  form.set("kind", "product-imagery");
  form.set("usage", "Use on shelf talkers and social posts. Do not alter the cans.");
  form.set("isConcept", "true");
  for (const [key, value] of Object.entries(extra)) form.set(key, value);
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

describe("Scenario 5 — partner operations and admin follow-through", () => {
  it("persists preferences and locations independently of the inquiry", async () => {
    const { deps, partner } = await setup();
    expect(
      (
        await portal(deps, partner.jar, "preferences.update", {
          flavorIds: ["raspberry-peach", "blackberry-lime"],
          openingQuantity: "500+",
        })
      ).status,
    ).toBe(200);
    const business = await deps.db.get<RetailBusiness>(COLLECTIONS.businesses, partner.businessId);
    expect(business).toMatchObject({ flavorIds: ["blackberry-lime", "raspberry-peach"], openingQuantity: "500+" });
    const inquiry = await deps.db.get<{ flavorIds: string[] }>(COLLECTIONS.inquiries, partner.inquiryId);
    expect(inquiry?.flavorIds).toEqual(["blackberry-lime", "strawberry-hibiscus"]);
    expect((await portal(deps, partner.jar, "preferences.update", { flavorIds: ["cola"] })).status).toBe(400);

    const created = await portal(deps, partner.jar, "locations.create", {
      name: "Second St",
      street: "2 Second St",
      city: "Murfreesboro",
      state: "TN",
      zip: "37130",
    });
    expect(created.status).toBe(200);
    expect(
      (
        await portal(deps, partner.jar, "locations.update", {
          id: created.body.id,
          name: "Second Street",
          street: "2 Second St",
          city: "Murfreesboro",
          state: "TN",
          zip: "37130-1234",
        })
      ).status,
    ).toBe(200);
    const locations = await partnerLocations(deps, partner.businessId);
    expect(locations.map((doc) => [doc.data.name, doc.data.zip, doc.data.published, doc.data.listingConsent])).toEqual([
      ["Second Street", "37130-1234", false, false],
    ]);
    expect(
      (await portal(deps, partner.jar, "locations.create", { name: "", street: "", city: "", state: "ZZ", zip: "1" }))
        .body.errors,
    ).toMatchObject({
      name: expect.any(String),
      street: expect.any(String),
      state: expect.any(String),
      zip: expect.any(String),
    });
  });

  it("handles sample requests, cancellations, admin transitions and notifications", async () => {
    const { deps, adminJar, partner } = await setup();
    const locationId = (
      await portal(deps, partner.jar, "locations.create", {
        name: "Grove",
        street: "9 Elm",
        city: "Franklin",
        state: "TN",
        zip: "37064",
      })
    ).body.id;
    const key = idempotencyKey();
    const request = {
      idempotencyKey: key,
      locationId,
      flavorIds: ["cranberry-orange"],
      recipientName: "Gus",
      recipientEmail: "gus@grove.example",
      addressConfirmed: true,
    };
    expect((await portal(deps, partner.jar, "samples.create", { ...request, addressConfirmed: false })).status).toBe(
      400,
    );
    const first = await portal(deps, partner.jar, "samples.create", request);
    expect(first.status).toBe(200);
    expect((await portal(deps, partner.jar, "samples.create", request)).body.id).toBe(first.body.id);
    const repeat = await portal(deps, partner.jar, "samples.create", { ...request, idempotencyKey: idempotencyKey() });
    expect(repeat.status).toBe(409);
    expect(lastEmailTo(deps, FOUNDER).subject).toBe("New sample request — Grove Deli");
    expect(lastEmailTo(deps, "owner@grove.example").subject).toBe("We received your Berry Fuse sample request");
    expect(lastEmailTo(deps, "owner@grove.example").text).toContain("doesn't mean a shipment is scheduled");

    expect((await portal(deps, partner.jar, "samples.cancel", { id: first.body.id })).status).toBe(200);
    deps.clock.advance(60_000);
    const second = await portal(deps, partner.jar, "samples.create", { ...request, idempotencyKey: idempotencyKey() });
    expect(second.status).toBe(200);

    expect((await admin(deps, adminJar, "sample.transition", { id: second.body.id, status: "delivered" })).status).toBe(
      409,
    );
    expect(
      (await admin(deps, adminJar, "sample.transition", { id: second.body.id, status: "approved", note: "Batch 1" }))
        .status,
    ).toBe(200);
    expect(lastEmailTo(deps, "owner@grove.example").subject).toBe("Your Berry Fuse sample request is approved");
    expect((await portal(deps, partner.jar, "samples.cancel", { id: second.body.id })).status).toBe(409);
    expect((await admin(deps, adminJar, "sample.transition", { id: second.body.id, status: "shipped" })).status).toBe(
      400,
    );
    expect(
      (await admin(deps, adminJar, "sample.transition", { id: second.body.id, status: "shipped", handoff: "local" }))
        .status,
    ).toBe(200);
    expect(lastEmailTo(deps, "owner@grove.example").text).toContain("local hand-off");

    await portal(deps, partner.jar, "locations.archive", { id: locationId, archived: true });
    const samples = await partnerSamples(deps, partner.businessId);
    expect(samples.map((doc) => doc.data.status)).toEqual(["shipped", "cancelled"]);
    const shipped = await deps.db.get<RetailSampleRequest>(COLLECTIONS.samples, second.body.id);
    expect(shipped?.delivery).toMatchObject({ name: "Grove", street: "9 Elm" });
    expect(shipped?.history.map((entry) => entry.status)).toEqual(["requested", "approved", "shipped"]);
    expect(
      (await portal(deps, partner.jar, "samples.create", { ...request, idempotencyKey: idempotencyKey() })).status,
    ).toBe(400);
  });

  it("delivers support requests to the founder with a receipt", async () => {
    const { deps, adminJar, partner } = await setup();
    const created = await portal(deps, partner.jar, "support.create", {
      idempotencyKey: idempotencyKey(),
      subject: "Display rack?",
      body: "Do you offer one?",
    });
    expect(created.status).toBe(200);
    expect(lastEmailTo(deps, FOUNDER).subject).toBe("New partner question — Grove Deli");
    expect(lastEmailTo(deps, FOUNDER).text).not.toContain("Do you offer one?");
    expect(lastEmailTo(deps, "owner@grove.example").subject).toBe("We received your question");
    expect((await admin(deps, adminJar, "support.update", { id: created.body.id, status: "closed" })).status).toBe(200);
  });

  it("publishes validated resources and protects downloads", async () => {
    const { deps, adminJar, partner } = await setup();
    expect(checkResourceFile(new TextEncoder().encode("<svg onload=alert(1)>"))).toEqual({
      ok: false,
      reason: "unsupported-type",
    });
    expect(
      checkResourceFile(new TextEncoder().encode("%PDF-1.7 /OpenAction << /S /JavaScript /JS (app.alert(1)) >>")),
    ).toEqual({ ok: false, reason: "active-content" });
    expect((await upload(deps, adminJar, new TextEncoder().encode("<html><script>"), "evil.png")).status).toBe(400);

    const uploaded = await upload(deps, adminJar, PNG, "Lineup Photo!.png");
    expect(uploaded.status).toBe(200);
    const id = uploaded.body.id as string;
    expect(await publishedResources(deps)).toEqual([]);
    expect((await admin(deps, adminJar, "resource.publish", { id })).status).toBe(200);
    expect(
      (await publishedResources(deps)).map((doc) => [doc.data.title, doc.data.isConcept, doc.data.version]),
    ).toEqual([["Six-can lineup", true, 1]]);

    const download = await handleResourceDownload(get(`/api/retailers/resources/${id}`, partner.jar), deps, id);
    expect(download.status).toBe(200);
    expect(download.headers.get("content-type")).toBe("image/png");
    expect(download.headers.get("content-disposition")).toBe('attachment; filename="Lineup-Photo.png"');
    expect(download.headers.get("x-content-type-options")).toBe("nosniff");
    expect(new Uint8Array(await download.arrayBuffer())).toEqual(PNG);

    const replaced = await upload(deps, adminJar, PNG, "v2.png", { replaceId: id });
    expect(replaced.body.version).toBe(2);
    expect((await publishedResources(deps))[0].data.version).toBe(2);
    await admin(deps, adminJar, "resource.archive", { id });
    expect((await handleResourceDownload(get(`/api/retailers/resources/${id}`, partner.jar), deps, id)).status).toBe(
      404,
    );
  });

  it("exposes failed deliveries and supports admin retry", async () => {
    const { deps, adminJar } = await setup();
    deps.mailer.failPermanently = true;
    await submitInquiry(deps, { email: "bounce@example.com" });
    deps.mailer.failPermanently = false;
    const failed = deps.db.all<NotificationJob>(COLLECTIONS.jobs).filter((doc) => doc.data.state === "failed");
    expect(failed.length).toBe(2);
    const retried = await admin(deps, adminJar, "job.retry", { id: failed[0].id });
    expect(retried.body).toEqual({ ok: true, state: "sent" });
    const invitationJob = deps.db
      .all<NotificationJob>(COLLECTIONS.jobs)
      .find((doc) => doc.data.template === "invitation");
    expect((await admin(deps, adminJar, "job.retry", { id: invitationJob!.id })).status).toBe(409);
  });

  it("exports safe CSV and honest metrics", async () => {
    const { deps } = await setup();
    await submitInquiry(deps, {
      email: "formula@example.com",
      businessName: '=HYPERLINK("http://x")',
      flavorIds: ["blackberry-lime"],
      openingQuantity: null,
      sampleInterest: null,
    });
    await submitInquiry(deps, {
      email: "formula@example.com",
      businessName: "Same Person Again",
      flavorIds: ["blackberry-lime"],
    });
    expect(csvCell("=1+1")).toBe(`"'=1+1"`);
    expect(csvCell("@SUM(A1)")).toBe(`"'@SUM(A1)"`);
    expect(csvCell('say "hi"')).toBe(`"say ""hi"""`);
    const csv = inquiriesCsv(await loadInquiries(deps));
    expect(csv).toContain(`"'=HYPERLINK(""http://x"")"`);
    expect(csv).not.toMatch(/,"=HYPERLINK/);

    const metrics = await computeMetrics(deps);
    expect(metrics.submissions).toBe(3);
    expect(metrics.uniqueInquirers).toBe(2);
    expect(metrics.repeatSubmissions).toBe(1);
    expect(metrics.flavorDenominator).toBe(2);
    expect(metrics.flavorInterest.find((item) => item.id === "blackberry-lime")?.count).toBe(2);
    expect(metrics.invitedBusinesses).toBe(1);
    expect(metrics.activatedBusinesses).toBe(1);
    const totalBucketed =
      metrics.openingBuckets.reduce((sum, bucket) => sum + bucket.count, 0) + metrics.openingUnknown;
    expect(totalBucketed).toBe(metrics.uniqueInquirers);
    expect(metrics.openingBuckets.find((bucket) => bucket.id === "500+")?.label).toMatch(/open-ended/);
  });
});
