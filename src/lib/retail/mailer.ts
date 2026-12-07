import type { RetailConfig } from "@/lib/retail/config";
import { emailReady } from "@/lib/retail/config";
import type { RetailDb } from "@/lib/retail/db";
import { COLLECTIONS } from "@/lib/retail/types";

export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Provider-side deduplication key. The notification job ID. */
  idempotencyKey: string;
};

export class TransportError extends Error {
  constructor(
    readonly category: "not-configured" | "rejected" | "rate-limited" | "provider-error" | "network",
    readonly transient: boolean,
  ) {
    super(`Email transport ${category}`);
  }
}

export interface EmailTransport {
  readonly kind: string;
  send(message: OutgoingEmail): Promise<{ id: string }>;
}

/** Resend HTTP API. Proposed provider; owner review pending. */
export function resendTransport(
  apiKey: string,
  from: string,
  replyTo: string | null,
  fetcher: typeof fetch = fetch,
): EmailTransport {
  return {
    kind: "resend",
    async send(message) {
      let response: Response;
      try {
        response = await fetcher("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key": message.idempotencyKey.slice(0, 256),
          },
          body: JSON.stringify({
            from,
            to: [message.to],
            subject: message.subject,
            html: message.html,
            text: message.text,
            ...(replyTo ? { reply_to: replyTo } : {}),
          }),
          signal: AbortSignal.timeout(8000),
        });
      } catch {
        throw new TransportError("network", true);
      }
      if (response.status === 429) throw new TransportError("rate-limited", true);
      if (response.status >= 500) throw new TransportError("provider-error", true);
      if (!response.ok) throw new TransportError("rejected", false);
      const payload = (await response.json().catch(() => null)) as { id?: unknown } | null;
      if (!payload || typeof payload.id !== "string") throw new TransportError("provider-error", true);
      return { id: payload.id };
    },
  };
}

/** Local emulator outbox. Accepted only while the Firestore emulator is configured. */
export function outboxTransport(db: RetailDb, now: () => Date): EmailTransport {
  return {
    kind: "outbox",
    async send(message) {
      const id = message.idempotencyKey.replace(/[^A-Za-z0-9_-]/g, "_");
      await db.set(COLLECTIONS.devOutbox, id, { ...message, createdAt: now() });
      return { id: `outbox:${id}` };
    },
  };
}

export type MemoryTransport = EmailTransport & {
  sent: OutgoingEmail[];
  /** Number of upcoming sends that fail with a transient error. */
  failNext: number;
  failPermanently: boolean;
};

export function memoryTransport(): MemoryTransport {
  const transport: MemoryTransport = {
    kind: "memory",
    sent: [],
    failNext: 0,
    failPermanently: false,
    async send(message) {
      if (transport.failPermanently) throw new TransportError("rejected", false);
      if (transport.failNext > 0) {
        transport.failNext -= 1;
        throw new TransportError("provider-error", true);
      }
      const duplicate = transport.sent.find((item) => item.idempotencyKey === message.idempotencyKey);
      if (duplicate) return { id: `memory:${duplicate.idempotencyKey}` };
      transport.sent.push(message);
      return { id: `memory:${message.idempotencyKey}` };
    },
  };
  return transport;
}

export function transportFromConfig(config: RetailConfig, db: RetailDb, now: () => Date): EmailTransport | null {
  if (!emailReady(config)) return null;
  if (config.emailTransport === "resend" && config.resendApiKey && config.emailFrom) {
    return resendTransport(config.resendApiKey, config.emailFrom, config.emailReplyTo);
  }
  if (config.emailTransport === "outbox") return outboxTransport(db, now);
  return null;
}
