import { describe, expect, it } from "vitest";
import { commerceEnabled, contactInboxReady, preferencePollReady, retailerInboxReady } from "@/config/features";
import { submitContact, submitFlavorPicks, submitRetailInquiry } from "@/lib/engagement";

describe("pre-launch engagement", () => {
  it("keeps commerce, flavor picks, and the other inboxes switched off", () => {
    expect(commerceEnabled).toBe(false);
    expect(preferencePollReady()).toBe(false);
    expect(contactInboxReady()).toBe(false);
    expect(retailerInboxReady()).toBe(false);
  });

  it("does not treat a finished six as a recorded vote", () => {
    const result = submitFlavorPicks();
    expect(result.ok).toBe(false);
    expect(result.status).toBe("not-configured");
    expect(result.message).toContain("not sent");
    expect(result.message).not.toContain("You've got great taste");
  });

  it("keeps contact and retail inquiries unsent", () => {
    expect(submitContact("not-an-email", "Hello")).toMatchObject({ status: "invalid" });
    expect(submitContact("ada@example.com", "Hi")).toMatchObject({ ok: false, status: "not-configured" });
    expect(submitRetailInquiry("ada@example.com", "")).toMatchObject({ status: "invalid" });
    const retail = submitRetailInquiry("ada@example.com", "We would like to carry Berry Fuse.");
    expect(retail.ok).toBe(false);
    expect(retail.message).toContain("Nothing was saved");
  });
});
