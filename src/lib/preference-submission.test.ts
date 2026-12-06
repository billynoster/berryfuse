import { describe, expect, it, vi } from "vitest";
import { slugs } from "@/lib/catalog";
import {
  EMAIL_REQUIRED_FOR_WAITLIST,
  EMAIL_WITHOUT_CONSENT,
  handlePreferenceSubmission,
  PREFERENCE_SUBMISSIONS_COLLECTION,
  savePreferenceSubmission,
  type PreferenceStore,
  type PreferenceWrite,
} from "@/lib/preference-submission";

const KEY = "11111111-1111-4111-8111-111111111111";

function body(overrides: Record<string, unknown> = {}) {
  return {
    idempotencyKey: KEY,
    selectionOrder: ["blackberry-lime", "blackberry-lime"],
    flavorQuantities: Object.fromEntries(slugs.map((slug) => [slug, slug === "blackberry-lime" ? 2 : 0])),
    selectionMethod: "manual",
    usedOneOfEach: false,
    waitlistOptIn: false,
    referralSource: null,
    utmCampaign: null,
    ...overrides,
  };
}

function memoryStore() {
  const docs = new Map<string, PreferenceWrite>();
  const store: PreferenceStore = {
    async createIfAbsent(id, fields) {
      if (docs.has(id)) return "exists";
      docs.set(id, fields);
      return "created";
    },
  };
  return { store, docs };
}

describe("preference submissions", () => {
  it("saves an anonymous selection once for the same idempotency key", async () => {
    const { store, docs } = memoryStore();
    const first = await savePreferenceSubmission(body(), store);
    const second = await savePreferenceSubmission(body(), store);
    expect(first).toEqual({ ok: true, status: "saved", submissionId: KEY });
    expect(second).toEqual({ ok: true, status: "saved", submissionId: KEY });
    expect(docs.size).toBe(1);
    const saved = docs.get(KEY);
    expect(saved?.totalCans).toBe(2);
    expect(saved?.flavorQuantities["blackberry-lime"]).toBe(2);
    expect(saved?.distinctFlavors).toBe(1);
    expect(saved?.firstSelectedFlavor).toBe("blackberry-lime");
    expect(saved?.isFullPack).toBe(false);
    expect(saved?.waitlistOptIn).toBe(false);
    expect(saved).not.toHaveProperty("subscriberEmail");
    expect(saved?.lineupVersion).toBe("1");
    expect(PREFERENCE_SUBMISSIONS_COLLECTION).toBe("preferenceSubmissions");
  });

  it("requires an email only when the waitlist box is checked", async () => {
    const { store, docs } = memoryStore();
    const missing = await savePreferenceSubmission(body({ waitlistOptIn: true }), store);
    expect(missing).toMatchObject({ ok: false, status: "invalid", message: EMAIL_REQUIRED_FOR_WAITLIST });
    const sneaky = await savePreferenceSubmission(body({ email: "ada@example.com" }), store);
    expect(sneaky).toMatchObject({ ok: false, message: EMAIL_WITHOUT_CONSENT });
    expect(docs.size).toBe(0);

    const opted = await savePreferenceSubmission(
      body({
        waitlistOptIn: true,
        email: "Ada@Example.com",
        selectionMethod: "shared",
        selectionOrder: ["strawberry-hibiscus"],
        flavorQuantities: Object.fromEntries(slugs.map((slug) => [slug, slug === "strawberry-hibiscus" ? 1 : 0])),
      }),
      store,
    );
    expect(opted.ok).toBe(true);
    expect(docs.get(KEY)?.subscriberEmail).toBe("ada@example.com");
    expect(docs.get(KEY)?.selectionMethod).toBe("shared");
    expect(docs.get(KEY)?.totalCans).toBe(1);
  });

  it("rejects a seventh can, an unknown flavor, and a quantity that does not match", async () => {
    const createIfAbsent = vi.fn();
    const store: PreferenceStore = { createIfAbsent };
    const seven = await handlePreferenceSubmission(request(body({ selectionOrder: Array.from({ length: 7 }, () => "blackberry-lime") })), store);
    expect(seven.status).toBe(400);
    const unknown = await handlePreferenceSubmission(
      request(body({ selectionOrder: ["not-a-flavor"], flavorQuantities: undefined })),
      store,
    );
    expect(unknown.status).toBe(400);
    const mismatch = await handlePreferenceSubmission(
      request(body({ flavorQuantities: { "blackberry-lime": 7 } })),
      store,
    );
    expect(mismatch.status).toBe(400);
    expect(createIfAbsent).not.toHaveBeenCalled();
  });
});

function request(payload: unknown): Request {
  return new Request("https://berryfuse.com/api/picks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}
