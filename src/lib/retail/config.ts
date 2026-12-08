/**
 * Server-only retail configuration. Every value comes from the environment.
 * No secret has a default. Test transports and emulators are accepted only when
 * the Firestore emulator is configured, so production fails closed.
 */

import { siteUrl } from "@/lib/seo";

export type EmailTransportKind = "resend" | "outbox" | "memory" | "none";

export type RetailConfig = {
  portalEnabled: boolean;
  appOrigin: string;
  allowedOrigins: string[];
  founderEmail: string | null;
  supportEmail: string | null;
  emailFrom: string | null;
  emailReplyTo: string | null;
  emailTransport: EmailTransportKind;
  resendApiKey: string | null;
  firebaseWebApiKey: string | null;
  authEmulatorHost: string | null;
  resourcesBucket: string | null;
  jobsSecret: string | null;
  emulator: boolean;
  production: boolean;
};

function value(env: NodeJS.ProcessEnv, key: string): string | null {
  const raw = env[key];
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  return trimmed ? trimmed : null;
}

function originOf(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Cloud Run serves the public site on both the apex and www. A retailer who
 * lands on either host posts the inquiry to that same host, so both origins
 * have to pass the CSRF check. Any other host stays off the list.
 */
function berryfuseHostPair(appOrigin: string): string[] {
  try {
    const url = new URL(appOrigin);
    const apex = url.hostname.toLowerCase().replace(/^www\./, "");
    if (apex !== "berryfuse.com") return [];
    return [`${url.protocol}//berryfuse.com`, `${url.protocol}//www.berryfuse.com`];
  } catch {
    return [];
  }
}

export function readRetailConfig(env: NodeJS.ProcessEnv = process.env): RetailConfig {
  const emulator = Boolean(value(env, "FIRESTORE_EMULATOR_HOST"));
  const production = env.NODE_ENV === "production" && !emulator;
  const appOrigin = originOf(value(env, "RETAIL_APP_ORIGIN")) ?? (production ? siteUrl : "http://localhost:3000");
  const extra = (value(env, "RETAIL_ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((item) => originOf(item.trim()))
    .filter((item): item is string => Boolean(item));
  const requested = (value(env, "RETAIL_EMAIL_TRANSPORT") ?? "none") as EmailTransportKind;
  let emailTransport: EmailTransportKind = ["resend", "outbox", "memory"].includes(requested) ? requested : "none";
  if ((emailTransport === "outbox" || emailTransport === "memory") && !emulator && env.NODE_ENV !== "test") {
    emailTransport = "none";
  }
  const authEmulatorHost = emulator || env.NODE_ENV === "test" ? value(env, "FIREBASE_AUTH_EMULATOR_HOST") : null;
  return {
    portalEnabled: value(env, "RETAIL_PORTAL_ENABLED") === "true",
    appOrigin,
    allowedOrigins: [...new Set([appOrigin, ...berryfuseHostPair(appOrigin), ...extra].filter(Boolean))],
    founderEmail: value(env, "RETAIL_FOUNDER_EMAIL"),
    supportEmail: value(env, "RETAIL_SUPPORT_EMAIL") ?? value(env, "RETAIL_FOUNDER_EMAIL"),
    emailFrom: value(env, "RETAIL_EMAIL_FROM"),
    emailReplyTo: value(env, "RETAIL_EMAIL_REPLY_TO"),
    emailTransport,
    resendApiKey: value(env, "RESEND_API_KEY"),
    firebaseWebApiKey: value(env, "FIREBASE_WEB_API_KEY"),
    authEmulatorHost,
    resourcesBucket: value(env, "RETAIL_RESOURCES_BUCKET"),
    jobsSecret: value(env, "RETAIL_JOBS_SECRET"),
    emulator,
    production,
  };
}

export function emailReady(config: RetailConfig): boolean {
  if (config.emailTransport === "none" || !config.emailFrom) return false;
  if (config.emailTransport === "resend") return Boolean(config.resendApiKey);
  return true;
}

export function identityReady(config: RetailConfig): boolean {
  return Boolean(config.firebaseWebApiKey || config.authEmulatorHost);
}

/**
 * Private retailer features (sign-in, portal, admin) stay closed unless the flag is on
 * and every dependency they need is configured.
 */
export function portalReadiness(config: RetailConfig): { ready: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!config.portalEnabled) missing.push("RETAIL_PORTAL_ENABLED");
  if (!config.appOrigin) missing.push("RETAIL_APP_ORIGIN");
  if (!identityReady(config)) missing.push("FIREBASE_WEB_API_KEY");
  if (!emailReady(config)) missing.push("RETAIL_EMAIL_TRANSPORT / RETAIL_EMAIL_FROM / RESEND_API_KEY");
  if (!config.founderEmail) missing.push("RETAIL_FOUNDER_EMAIL");
  return { ready: missing.length === 0, missing };
}
