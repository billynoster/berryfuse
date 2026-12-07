import { MemoryBlobStore } from "@/lib/retail/blobs";
import { readRetailConfig } from "@/lib/retail/config";
import { MemoryDb } from "@/lib/retail/db";
import type { RetailDeps } from "@/lib/retail/deps";
import { FakeIdentityProvider } from "@/lib/retail/identity";
import { memoryTransport, type MemoryTransport } from "@/lib/retail/mailer";

export const ORIGIN = "http://localhost:3000";
export const FOUNDER = "founder@berryfuse.test";

export type TestDeps = RetailDeps & {
  db: MemoryDb;
  identity: FakeIdentityProvider;
  mailer: MemoryTransport;
  blobs: MemoryBlobStore;
  clock: { now: Date; advance(ms: number): void };
};

/** Isolated fixtures: in-memory database, fake identity provider and test email transport. */
export function createTestDeps(env: Record<string, string> = {}): TestDeps {
  const config = readRetailConfig({
    NODE_ENV: "test",
    RETAIL_PORTAL_ENABLED: "true",
    RETAIL_APP_ORIGIN: ORIGIN,
    RETAIL_EMAIL_TRANSPORT: "memory",
    RETAIL_EMAIL_FROM: "Berry Fuse <hello@berryfuse.test>",
    RETAIL_FOUNDER_EMAIL: FOUNDER,
    FIREBASE_AUTH_EMULATOR_HOST: "fake-identity",
    ...env,
  } as NodeJS.ProcessEnv);
  const clock = {
    now: new Date("2027-03-01T15:00:00Z"),
    advance(ms: number) {
      clock.now = new Date(clock.now.getTime() + ms);
    },
  };
  return {
    config,
    db: new MemoryDb(),
    identity: new FakeIdentityProvider(),
    mailer: memoryTransport(),
    blobs: new MemoryBlobStore(),
    now: () => new Date(clock.now),
    clock,
  };
}

export type Jar = Map<string, string>;

export function newJar(): Jar {
  return new Map();
}

export function absorbCookies(jar: Jar, response: Response) {
  for (const header of response.headers.getSetCookie()) {
    const [pair, ...attributes] = header.split(";");
    const index = pair.indexOf("=");
    const name = pair.slice(0, index).trim();
    const value = decodeURIComponent(pair.slice(index + 1).trim());
    const maxAge = attributes.find((item) => item.trim().toLowerCase().startsWith("max-age="));
    if (value === "" || maxAge?.trim().toLowerCase() === "max-age=0") jar.delete(name);
    else jar.set(name, value);
  }
}

export function cookieString(jar: Jar): string {
  return [...jar.entries()].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; ");
}

export function post(
  path: string,
  body: unknown,
  options: { jar?: Jar; origin?: string | null; ip?: string } = {},
): Request {
  const headers = new Headers({ "Content-Type": "application/json", "x-forwarded-for": options.ip ?? "203.0.113.10" });
  if (options.origin !== null) headers.set("Origin", options.origin ?? ORIGIN);
  if (options.jar && options.jar.size) headers.set("Cookie", cookieString(options.jar));
  return new Request(`${ORIGIN}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
}

export function get(path: string, jar?: Jar): Request {
  const headers = new Headers();
  if (jar && jar.size) headers.set("Cookie", cookieString(jar));
  return new Request(`${ORIGIN}${path}`, { method: "GET", headers });
}

export function lastEmailTo(deps: TestDeps, to: string) {
  const matches = deps.mailer.sent.filter((message) => message.to === to);
  return matches[matches.length - 1];
}

export function linkFrom(text: string, path: string): URL {
  const match = text.match(new RegExp(`${ORIGIN.replace(/[.:/]/g, "\\$&")}${path.replace(/[/]/g, "\\/")}[^\\s]*`));
  if (!match) throw new Error(`No ${path} link in email`);
  return new URL(match[0]);
}

let keyCounter = 0;
export function idempotencyKey(): string {
  keyCounter += 1;
  return `00000000-0000-4000-8000-${String(keyCounter).padStart(12, "0")}`;
}

export function inquiryPayload(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    idempotencyKey: idempotencyKey(),
    businessName: "Hillside Market",
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada.owner@gmail.com",
    businessType: "specialty-market",
    city: "Franklin",
    state: "TN",
    zip: "37064",
    flavorIds: ["strawberry-hibiscus", "blackberry-lime"],
    openingQuantity: "48-95",
    sampleInterest: "yes",
    contactConsentShown: true,
    elapsedMs: 45_000,
    ...overrides,
  };
}
