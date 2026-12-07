import { LIMITS } from "@/lib/retail/constants";
import type { RetailConfig } from "@/lib/retail/config";
import { isRecord } from "@/lib/retail/validation";

export const NO_STORE = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
  "Referrer-Policy": "no-referrer",
};

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { ...NO_STORE, ...headers } });
}

export function notFound(): Response {
  return json({ ok: false, error: "not-found" }, 404);
}

export function forbidden(): Response {
  return json({ ok: false, error: "forbidden" }, 403);
}

export function unauthorized(): Response {
  return json({ ok: false, error: "unauthorized" }, 401);
}

export function invalid(errors: Record<string, string>): Response {
  return json({ ok: false, error: "invalid", errors }, 400);
}

export function tooMany(): Response {
  return json(
    { ok: false, error: "rate-limited", message: "Too many attempts. Wait a few minutes and try again." },
    429,
  );
}

/**
 * CSRF defense for cookie-authenticated mutations: the Origin header must name an allowed
 * origin, and browsers that send Fetch Metadata must report a same-origin request.
 */
export function sameOrigin(request: Request, config: RetailConfig): boolean {
  const origin = request.headers.get("origin");
  if (!origin || !config.allowedOrigins.includes(origin)) return false;
  const site = request.headers.get("sec-fetch-site");
  return site === null || site === "same-origin";
}

/** Reads a bounded JSON object. Rejects other content types, which also forces a CORS preflight cross-site. */
export async function readJson(
  request: Request,
  maxBytes: number = LIMITS.requestBytes,
): Promise<Record<string, unknown> | null> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) return null;
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) return null;
  let text: string;
  try {
    text = await request.text();
  } catch {
    return null;
  }
  if (Buffer.byteLength(text) > maxBytes) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  return first || request.headers.get("x-real-ip") || "unknown";
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) {
      try {
        return decodeURIComponent(rest.join("="));
      } catch {
        return null;
      }
    }
  }
  return null;
}

export type CookieOptions = { maxAge: number; httpOnly?: boolean; path?: string };

export function cookieHeader(
  name: string,
  value: string,
  config: RetailConfig,
  { maxAge, httpOnly = true, path = "/" }: CookieOptions,
): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${path}`, `Max-Age=${maxAge}`, "SameSite=Lax"];
  if (httpOnly) parts.push("HttpOnly");
  if (config.appOrigin.startsWith("https:")) parts.push("Secure");
  return parts.join("; ");
}

export function clearCookieHeader(name: string, config: RetailConfig, path = "/"): string {
  return cookieHeader(name, "", config, { maxAge: 0, path });
}

/** Only same-site relative paths under the retail areas. Blocks //evil.com, backslashes and schemes. */
export function safeNext(value: unknown, fallback = "/retailers/dashboard"): string {
  if (typeof value !== "string" || value.length > 300) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || /[\u0000-\u001F]/.test(value))
    return fallback;
  let url: URL;
  try {
    url = new URL(value, "https://placeholder.invalid");
  } catch {
    return fallback;
  }
  if (url.origin !== "https://placeholder.invalid") return fallback;
  if (!/^\/(retailers|admin\/retailers)(\/|$|\?)/.test(url.pathname + (url.search ? "?" : ""))) return fallback;
  if (url.pathname.startsWith("/retailers/auth") || url.pathname === "/retailers/sign-in") return fallback;
  return `${url.pathname}${url.search}`;
}
