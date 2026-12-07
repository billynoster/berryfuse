import { createHash, randomBytes, randomUUID } from "node:crypto";

/** Server-generated record ID. */
export function newId(): string {
  return randomUUID();
}

/** 256-bit URL-safe secret for invitation links. Only its digest is stored. */
export function newSecretToken(): string {
  return randomBytes(32).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function isTokenShape(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{32,128}$/.test(value);
}
