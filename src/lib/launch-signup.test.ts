import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/launch/route";
import { launchList } from "@/config/features";
import {
  handleLaunchSignup,
  isAlreadyExistsError,
  LAUNCH_EMAIL_INVALID_MESSAGE,
  LAUNCH_EMAIL_REQUIRED_MESSAGE,
  LAUNCH_FORM_NOTE,
  LAUNCH_NOT_SAVED_MESSAGE,
  LAUNCH_PRIVACY_LINE,
  LAUNCH_SAVED_MESSAGE,
  LAUNCH_SIGNUP_SOURCE,
  launchSignupFields,
  readLaunchSignupResult,
  saveLaunchSignup,
  validateLaunchEmail,
  type LaunchSignupStore,
} from "@/lib/launch-signup";

function memoryStore() {
  const docs = new Map<string, { email: string; source: typeof LAUNCH_SIGNUP_SOURCE }>();
  const store: LaunchSignupStore = {
    async createIfAbsent(email) {
      if (docs.has(email)) return "exists";
      docs.set(email, { email, source: LAUNCH_SIGNUP_SOURCE });
      return "created";
    },
  };
  return { docs, store };
}

function post(email: unknown) {
  return new Request("http://localhost/api/launch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
}

describe("launch email validation", () => {
  it("rejects empty and invalid addresses", () => {
    expect(validateLaunchEmail("")).toEqual({ ok: false, reason: "empty" });
    expect(validateLaunchEmail("   ")).toEqual({ ok: false, reason: "empty" });
    expect(validateLaunchEmail("not-an-email")).toEqual({ ok: false, reason: "invalid" });
    expect(validateLaunchEmail("a@b")).toEqual({ ok: false, reason: "invalid" });
    expect(validateLaunchEmail("a@b.c")).toEqual({ ok: false, reason: "invalid" });
    expect(validateLaunchEmail("ada@@example.com")).toEqual({ ok: false, reason: "invalid" });
    expect(validateLaunchEmail("ada..bee@example.com")).toEqual({ ok: false, reason: "invalid" });
    expect(validateLaunchEmail(".ada@example.com")).toEqual({ ok: false, reason: "invalid" });
    expect(validateLaunchEmail(12)).toEqual({ ok: false, reason: "invalid" });
  });

  it("stores a normal address in lowercase", () => {
    expect(validateLaunchEmail("  Ada+List@Example.COM ")).toEqual({
      ok: true,
      email: "ada+list@example.com",
    });
  });
});

describe("launch signup write", () => {
  it("saves one document and treats a repeat as success", async () => {
    const { docs, store } = memoryStore();
    const first = await saveLaunchSignup("Ada@Example.com", store);
    const second = await saveLaunchSignup("ada@example.com", store);
    expect(first).toEqual({ ok: true, status: "saved", message: LAUNCH_SAVED_MESSAGE });
    expect(second).toEqual(first);
    expect([...docs.keys()]).toEqual(["ada@example.com"]);
    expect(docs.get("ada@example.com")).toEqual({ email: "ada@example.com", source: LAUNCH_SIGNUP_SOURCE });
  });

  it("does not claim a save when the write fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const store: LaunchSignupStore = {
      async createIfAbsent() {
        throw Object.assign(new Error("denied"), { code: 7 });
      },
    };
    const result = await saveLaunchSignup("ada@example.com", store);
    expect(result).toEqual({ ok: false, status: "error", message: LAUNCH_NOT_SAVED_MESSAGE });
    expect(result.ok).toBe(false);
    error.mockRestore();
  });

  it("records created time and the site form as the source", () => {
    const createdAt = { sentinel: "server" };
    expect(launchSignupFields("ada@example.com", createdAt)).toEqual({
      email: "ada@example.com",
      createdAt,
      source: "site-form",
    });
  });

  it("recognizes an existing document without a second write", () => {
    expect(isAlreadyExistsError({ code: 6 })).toBe(true);
    expect(isAlreadyExistsError({ code: "already-exists" })).toBe(true);
    expect(isAlreadyExistsError({ code: 7 })).toBe(false);
  });
});

describe("launch signup route", () => {
  it("returns saved only after the store accepts the address", async () => {
    const { docs, store } = memoryStore();
    const response = await handleLaunchSignup(post("Ada@Example.com"), store);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ ok: true, status: "saved", message: LAUNCH_SAVED_MESSAGE });
    expect(docs.size).toBe(1);

    const repeat = await handleLaunchSignup(post("ada@example.com"), store);
    expect(repeat.status).toBe(200);
    expect(docs.size).toBe(1);
  });

  it("rejects empty and invalid bodies", async () => {
    const { docs, store } = memoryStore();
    const empty = await handleLaunchSignup(post("  "), store);
    const invalid = await handleLaunchSignup(post("not-an-email"), store);
    const broken = await handleLaunchSignup(
      new Request("http://localhost/api/launch", { method: "POST", body: "{" }),
      store,
    );
    expect(empty.status).toBe(400);
    expect(await empty.json()).toMatchObject({ ok: false, message: LAUNCH_EMAIL_REQUIRED_MESSAGE });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({ ok: false, message: LAUNCH_EMAIL_INVALID_MESSAGE });
    expect(broken.status).toBe(400);
    expect(docs.size).toBe(0);
  });

  it("says nothing was saved when the write throws", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const store: LaunchSignupStore = {
      async createIfAbsent() {
        throw new Error("unavailable");
      },
    };
    const response = await handleLaunchSignup(post("ada@example.com"), store);
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      ok: false,
      status: "error",
      message: LAUNCH_NOT_SAVED_MESSAGE,
    });
    error.mockRestore();
  });

  it("does not open a Firestore client for an invalid post", async () => {
    const response = await POST(post(""));
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ ok: false, status: "invalid" });
  });
});

describe("launch signup client result", () => {
  it("shows saved only for the exact server success", () => {
    expect(readLaunchSignupResult({ ok: true, status: "saved", message: LAUNCH_SAVED_MESSAGE }, true)).toEqual({
      ok: true,
      status: "saved",
      message: LAUNCH_SAVED_MESSAGE,
    });
    expect(readLaunchSignupResult({ ok: true, status: "saved", message: "We sent you an email." }, true)).toEqual({
      ok: false,
      status: "error",
      message: LAUNCH_NOT_SAVED_MESSAGE,
    });
    expect(readLaunchSignupResult({ ok: true, status: "saved", message: LAUNCH_SAVED_MESSAGE }, false).ok).toBe(false);
    expect(readLaunchSignupResult(null, true).message).toBe(LAUNCH_NOT_SAVED_MESSAGE);
  });

  it("does not describe a sent message, a payment, or a closed list", () => {
    expect(launchList.privacyNotice).toBe(LAUNCH_PRIVACY_LINE);
    for (const message of [LAUNCH_SAVED_MESSAGE, LAUNCH_FORM_NOTE, LAUNCH_PRIVACY_LINE, LAUNCH_NOT_SAVED_MESSAGE]) {
      expect(message.toLowerCase()).not.toMatch(/\b(sent|emailed|inbox|checkout|payment|price)\b/);
      expect(message).not.toContain("not open");
      expect(message).not.toContain("Preview only");
      expect(message).not.toContain("Vintage Orchard preview");
    }
  });
});

describe("pre-launch public copy", () => {
  it("does not say Vintage Orchard preview or Preview only", () => {
    for (const file of sourceFiles("src")) {
      if (file.endsWith(".test.ts")) continue;
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toContain("Vintage Orchard preview");
      expect(text, file).not.toContain("Preview only");
    }
  });
});

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) found.push(...sourceFiles(path));
    else found.push(path);
  }
  return found;
}
