import type { RetailDb } from "@/lib/retail/db";
import { sha256 } from "@/lib/retail/tokens";
import { COLLECTIONS } from "@/lib/retail/types";

export type RateRule = { name: string; limit: number; windowSeconds: number };

export const RATE_RULES = {
  inquiryPerIp: { name: "inquiry-ip", limit: 8, windowSeconds: 3600 },
  inquiryPerEmail: { name: "inquiry-email", limit: 4, windowSeconds: 3600 },
  signInPerIp: { name: "signin-ip", limit: 10, windowSeconds: 900 },
  signInPerEmail: { name: "signin-email", limit: 3, windowSeconds: 900 },
  completePerIp: { name: "complete-ip", limit: 20, windowSeconds: 900 },
  partnerWrite: { name: "partner-write", limit: 60, windowSeconds: 600 },
} as const satisfies Record<string, RateRule>;

/**
 * Fixed-window counter shared across Cloud Run instances. Keys are hashed, so no raw
 * IP address or email is stored. `expiresAt` is meant for a Firestore TTL policy.
 * Fails open on storage errors so an outage does not block legitimate inquiries.
 */
export async function allowRequest(db: RetailDb, rule: RateRule, key: string, now: Date): Promise<boolean> {
  const windowStart = Math.floor(now.getTime() / (rule.windowSeconds * 1000)) * rule.windowSeconds * 1000;
  const id = sha256(`${rule.name}:${key}:${windowStart}`);
  try {
    return await db.runTransaction(async (tx) => {
      const current = await tx.get<{ count: number }>(COLLECTIONS.rateLimits, id);
      const count = (current?.count ?? 0) + 1;
      if (count > rule.limit) return false;
      tx.set(COLLECTIONS.rateLimits, id, {
        rule: rule.name,
        count,
        windowStart: new Date(windowStart),
        expiresAt: new Date(windowStart + rule.windowSeconds * 2000),
      });
      return true;
    });
  } catch {
    return true;
  }
}
