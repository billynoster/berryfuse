import type { RetailDb, RetailTx } from "@/lib/retail/db";
import { newId } from "@/lib/retail/tokens";
import { COLLECTIONS, type AuditEvent } from "@/lib/retail/types";

export type Actor = { type: AuditEvent["actorType"]; id: string | null };

export function auditEvent(
  actor: Actor,
  subjectType: AuditEvent["subjectType"],
  subjectId: string,
  action: string,
  at: Date,
  detail: AuditEvent["detail"] = {},
): AuditEvent {
  return { subjectType, subjectId, actorType: actor.type, actorId: actor.id, action, detail, at };
}

export function recordAudit(target: RetailTx, event: AuditEvent): void {
  target.create(COLLECTIONS.audit, newId(), event);
}

export async function writeAudit(db: RetailDb, event: AuditEvent): Promise<void> {
  await db.create(COLLECTIONS.audit, newId(), event);
}
