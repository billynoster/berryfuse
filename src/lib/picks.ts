import { draftTotal, emptyDraft, type Draft } from "@/lib/pack";

export const PICKS_KEY = "berry-fuse-picks-v1";

const REMAINING_WORDS = ["zero", "one", "two", "three", "four", "five", "six"] as const;

export function selectionLabel(total: number, size: number): string {
  if (total <= 0) return `0 of ${size} selected`;
  const remaining = size - total;
  if (remaining > 0) {
    const word = REMAINING_WORDS[remaining] ?? String(remaining);
    return `Choose ${word} more`;
  }
  return size === 6 ? "Your six are ready!" : `Your ${size} are ready!`;
}

export function parsePicks(raw: string | null, slugs: readonly string[], packSize: number): Draft {
  const empty = emptyDraft(slugs);
  if (!raw) return empty;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return empty;
  }
  if (!data || typeof data !== "object") return empty;
  const counts = (data as { version?: unknown; counts?: unknown }).counts;
  if ((data as { version?: unknown }).version !== 1) return empty;
  if (!counts || typeof counts !== "object" || Array.isArray(counts)) return empty;

  const next = emptyDraft(slugs);
  let total = 0;
  for (const [key, value] of Object.entries(counts)) {
    if (!slugs.includes(key)) return empty;
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) return empty;
    next[key] = value;
    total += value;
  }
  if (total > packSize) return empty;
  return next;
}

export function serializePicks(draft: Draft): string {
  return JSON.stringify({ version: 1, counts: draft });
}

type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribePicks(listener: Listener): () => void {
  listeners.add(listener);
  if (typeof window !== "undefined") {
    const onStorage = (event: StorageEvent) => {
      if (event.key === PICKS_KEY) listener();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }
  return () => listeners.delete(listener);
}

function emitPicks() {
  listeners.forEach((listener) => listener());
}

export function getPicksSnapshot(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(PICKS_KEY) ?? "";
  } catch {
    return "";
  }
}

export function getServerPicksSnapshot(): string {
  return "";
}

export function writePicks(draft: Draft): void {
  const raw = serializePicks(draft);
  try {
    window.localStorage.setItem(PICKS_KEY, raw);
  } catch {
    return;
  }
  emitPicks();
}

export function picksTotal(draft: Draft): number {
  return draftTotal(draft);
}
