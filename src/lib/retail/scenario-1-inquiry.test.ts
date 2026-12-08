import { describe, expect, it } from "vitest";
import { LAUNCH_SIGNUPS_COLLECTION } from "@/lib/launch-signup";
import { FLAVOR_IDS } from "@/lib/retail/constants";
import { selectAllFlavors, selectionSummary, toggleFlavor } from "@/lib/retail/flavor-selection";
import { handleInquiry, inquiryIdFor } from "@/lib/retail/inquiries";
import { runDueJobs } from "@/lib/retail/notifications";
import { createTestDeps, FOUNDER, idempotencyKey, inquiryPayload, lastEmailTo, post } from "@/lib/retail/test-support";
import { COLLECTIONS, type NotificationJob, type RetailInquiry } from "@/lib/retail/types";

const submit = (deps: ReturnType<typeof createTestDeps>, body: unknown, options = {}) =>
  handleInquiry(post("/api/retailers/inquiries", body, options), deps);

describe("Scenario 1 — anonymous retail inquiry", () => {
  it("saves an inquiry without marketing consent and sends receipt and founder alert", async () => {
    const deps = createTestDeps();
    const body = inquiryPayload({
      zip: "02134-0001",
      state: "MA",
      phone: "(615) 555-0100",
      website: "hillside.example",
    });
    const response = await submit(deps, body);
    expect(response.status).toBe(200);
    const payload = await response.json();
    expect(payload).toMatchObject({ ok: true, status: "saved" });

    const saved = await deps.db.get<RetailInquiry>(COLLECTIONS.inquiries, payload.inquiryId);
    expect(saved).toMatchObject({
      businessName: "Hillside Market",
      emailNormalized: "ada.owner@gmail.com",
      zip: "02134-0001",
      state: "MA",
      website: "https://hillside.example/",
      flavorIds: ["blackberry-lime", "strawberry-hibiscus"],
      stage: "new",
      businessId: null,
      duplicateReview: "none",
      source: "retailers-page",
    });
    expect(saved?.marketingConsent).toMatchObject({ granted: false, at: null, copyVersion: expect.any(String) });
    expect(saved?.contactConsent.granted).toBe(true);
    expect(await deps.db.get(LAUNCH_SIGNUPS_COLLECTION, "ada.owner@gmail.com")).toBeNull();

    const receipt = lastEmailTo(deps, "ada.owner@gmail.com");
    expect(receipt.subject).toBe("Thanks for your interest in Berry Fuse™!");
    expect(receipt.text).toContain("Hi Ada, thanks for telling us about Hillside Market.");
    const alert = lastEmailTo(deps, FOUNDER);
    expect(alert.subject).toBe("New retail inquiry — Hillside Market, Franklin, MA");
    expect(alert.text).toContain(`/admin/retailers/inquiries/${payload.inquiryId}`);
    expect(alert.text).not.toContain("(615) 555-0100");
  });

  it("records explicit marketing consent once and never duplicates a subscription", async () => {
    const deps = createTestDeps();
    const first = await (await submit(deps, inquiryPayload({ marketingOptIn: true }))).json();
    const signup = await deps.db.get<Record<string, unknown>>(LAUNCH_SIGNUPS_COLLECTION, "ada.owner@gmail.com");
    expect(signup).toMatchObject({
      source: "retail-inquiry",
      consent: { source: "retailers-page", inquiryId: first.inquiryId },
    });
    const inquiry = await deps.db.get<RetailInquiry>(COLLECTIONS.inquiries, first.inquiryId);
    expect(inquiry?.marketingConsent).toMatchObject({ granted: true, at: deps.clock.now });

    deps.clock.advance(86_400_000);
    await submit(deps, inquiryPayload({ marketingOptIn: true }));
    expect(deps.db.all(LAUNCH_SIGNUPS_COLLECTION)).toHaveLength(1);
    expect(await deps.db.get(LAUNCH_SIGNUPS_COLLECTION, "ada.owner@gmail.com")).toEqual(signup);
  });

  it("is retry-safe for the same idempotency key and allows legitimate repeats", async () => {
    const deps = createTestDeps();
    const body = inquiryPayload();
    const [a, b] = await Promise.all([submit(deps, body), submit(deps, body)]);
    const [first, second] = [await a.json(), await b.json()];
    expect(first.inquiryId).toBe(second.inquiryId);
    expect(deps.db.all(COLLECTIONS.inquiries)).toHaveLength(1);
    expect(deps.mailer.sent).toHaveLength(2);

    const replay = await (await submit(deps, body)).json();
    expect(replay.inquiryId).toBe(first.inquiryId);
    expect(deps.mailer.sent).toHaveLength(2);

    const conflict = await submit(deps, { ...body, email: "someone.else@example.com" });
    expect(conflict.status).toBe(409);

    deps.clock.advance(7 * 86_400_000);
    const later = await (await submit(deps, inquiryPayload({ businessName: "Hillside Market East" }))).json();
    expect(later.inquiryId).not.toBe(first.inquiryId);
    const repeat = await deps.db.get<RetailInquiry>(COLLECTIONS.inquiries, later.inquiryId);
    expect(repeat?.possibleDuplicateOf).toEqual([first.inquiryId]);
    expect(repeat?.duplicateReview).toBe("pending");
    expect(repeat?.businessId).toBeNull();
  });

  it("keeps a saved inquiry successful when email fails, then retries", async () => {
    const deps = createTestDeps();
    deps.mailer.failNext = 2;
    const response = await submit(deps, inquiryPayload());
    expect(response.status).toBe(200);
    const { inquiryId } = await response.json();
    expect(await deps.db.get(COLLECTIONS.inquiries, inquiryId)).not.toBeNull();
    const jobs = deps.db.all<NotificationJob>(COLLECTIONS.jobs);
    expect(jobs.map((job) => job.data.state)).toEqual(["pending", "pending"]);
    expect(jobs.every((job) => job.data.lastError === "provider-error" && job.data.attempts === 1)).toBe(true);

    expect(await runDueJobs(deps)).toMatchObject({ attempted: 0 });
    deps.clock.advance(2 * 60_000);
    expect(await runDueJobs(deps)).toMatchObject({ attempted: 2, sent: 2 });
    expect(deps.mailer.sent).toHaveLength(2);
    expect(await runDueJobs(deps)).toMatchObject({ attempted: 0 });
  });

  it("marks delivery failed and visible when email is not configured", async () => {
    const deps = createTestDeps();
    const response = await handleInquiry(post("/api/retailers/inquiries", inquiryPayload()), { ...deps, mailer: null });
    expect(response.status).toBe(200);
    const jobs = deps.db.all<NotificationJob>(COLLECTIONS.jobs);
    expect(jobs.every((job) => job.data.state === "pending" && job.data.lastError === "not-configured")).toBe(true);
  });

  it("reports a failed save honestly and keeps nothing", async () => {
    const deps = createTestDeps();
    deps.db.failNextWrites = 10;
    const response = await submit(deps, inquiryPayload());
    expect(response.status).toBe(503);
    expect((await response.json()).message).toMatch(/couldn't save/);
    deps.db.failNextWrites = 0;
    expect(deps.db.all(COLLECTIONS.inquiries)).toHaveLength(0);
  });

  it("validates required fields, ZIP, URLs and the field allowlist", async () => {
    const deps = createTestDeps();
    const missing = await submit(
      deps,
      inquiryPayload({ businessName: "", zip: "3706", website: "javascript:alert(1)", businessType: "other" }),
    );
    expect(missing.status).toBe(400);
    const { errors } = await missing.json();
    expect(Object.keys(errors).sort()).toEqual(["businessName", "businessTypeOther", "website", "zip"]);
    expect((await submit(deps, inquiryPayload({ isAdmin: true }))).status).toBe(400);
    expect((await submit(deps, inquiryPayload({ flavorIds: ["blackberry-lime", "cola"] }))).status).toBe(400);
    expect((await submit(deps, inquiryPayload({ notes: "x".repeat(2001) }))).status).toBe(400);
    expect((await submit(deps, inquiryPayload(), { origin: "https://evil.example" })).status).toBe(403);
    expect((await submit(deps, inquiryPayload(), { origin: null })).status).toBe(403);
    expect(deps.db.all(COLLECTIONS.inquiries)).toHaveLength(0);
  });

  it("escapes template variables in emails", async () => {
    const deps = createTestDeps();
    await submit(deps, inquiryPayload({ businessName: `<img src=x onerror="alert(1)">`, email: "esc@example.com" }));
    const receipt = lastEmailTo(deps, "esc@example.com");
    expect(receipt.html).not.toContain("<img src=x");
    expect(receipt.html).toContain("&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
    expect(lastEmailTo(deps, FOUNDER).subject).not.toMatch(/[\r\n]/);
  });

  it("saves suspected bot submissions for review without sending mail", async () => {
    const deps = createTestDeps();
    const response = await submit(deps, inquiryPayload({ companyFax: "555", email: "bot@example.com" }));
    expect(response.status).toBe(200);
    const [doc] = deps.db.all<RetailInquiry>(COLLECTIONS.inquiries);
    expect(doc.data.suspectedSpam).toBe(true);
    expect(deps.mailer.sent).toHaveLength(0);
  });

  it("rate-limits repeated submissions from one address", async () => {
    const deps = createTestDeps();
    const statuses: number[] = [];
    for (let index = 0; index < 6; index += 1) {
      statuses.push((await submit(deps, inquiryPayload({ idempotencyKey: idempotencyKey() }))).status);
    }
    expect(statuses.slice(0, 4)).toEqual([200, 200, 200, 200]);
    expect(statuses[4]).toBe(429);
  });

  it("saves an inquiry posted from www when only the apex origin is configured", async () => {
    const deps = createTestDeps({
      NODE_ENV: "production",
      RETAIL_APP_ORIGIN: "https://berryfuse.com",
      RETAIL_PORTAL_ENABLED: "false",
      RETAIL_EMAIL_TRANSPORT: "none",
    });
    expect(deps.config.allowedOrigins).toEqual(["https://berryfuse.com", "https://www.berryfuse.com"]);

    const saved = await submit(deps, inquiryPayload({ email: "www.shop@example.com" }), {
      origin: "https://www.berryfuse.com",
    });
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ ok: true, status: "saved" });
    expect(deps.db.all(COLLECTIONS.inquiries)).toHaveLength(1);

    const foreign = await submit(deps, inquiryPayload({ email: "evil@example.com" }), {
      origin: "https://evil.example",
    });
    expect(foreign.status).toBe(403);
    expect(deps.db.all(COLLECTIONS.inquiries)).toHaveLength(1);
  });

  it("derives a stable server ID from the idempotency key", () => {
    const key = idempotencyKey();
    expect(inquiryIdFor(key)).toBe(inquiryIdFor(key));
    expect(inquiryIdFor(key)).not.toContain(key);
  });

  it("keeps cans and form in one canonical flavor selection", () => {
    let selection: string[] = [];
    selection = toggleFlavor(selection, "cranberry-orange", FLAVOR_IDS);
    selection = toggleFlavor(selection, "blackberry-lime", FLAVOR_IDS);
    expect(selection).toEqual(["blackberry-lime", "cranberry-orange"]);
    selection = toggleFlavor(selection, "cranberry-orange", FLAVOR_IDS);
    expect(selection).toEqual(["blackberry-lime"]);
    expect(toggleFlavor(selection, "cola", FLAVOR_IDS)).toEqual(["blackberry-lime"]);
    expect(selectAllFlavors(FLAVOR_IDS)).toHaveLength(6);
    expect(selectionSummary(0, 6)).toBe("No flavors selected");
    expect(selectionSummary(2, 6)).toBe("2 of 6 selected");
    expect(selectionSummary(6, 6)).toBe("All 6 selected");
  });
});
