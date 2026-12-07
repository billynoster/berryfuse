import { describe, expect, it } from "vitest";
import { commerceEnabled, contactInboxReady, preferencePollReady } from "@/config/features";
import { submitContact, submitFlavorPicks } from "@/lib/engagement";

describe("pre-launch engagement", () => {
  it("keeps commerce, flavor picks, and the other inboxes switched off", () => {
    expect(commerceEnabled).toBe(false);
    expect(preferencePollReady()).toBe(false);
    expect(contactInboxReady()).toBe(false);
  });

  it("does not treat a finished six as a recorded vote", () => {
    const result = submitFlavorPicks();
    expect(result.ok).toBe(false);
    expect(result.status).toBe("not-configured");
    expect(result.message).toContain("not sent");
    expect(result.message).not.toContain("You've got great taste");
  });

  it("keeps contact messages unsent", () => {
    expect(submitContact("not-an-email", "Hello")).toMatchObject({ status: "invalid" });
    expect(submitContact("ada@example.com", "Hi")).toMatchObject({ ok: false, status: "not-configured" });
    const contact = submitContact("ada@example.com", "We would like to say hello.");
    expect(contact.message).toContain("Nothing was saved");
  });
});
