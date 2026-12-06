import { decrement, draftTotal, emptyDraft, increment, type Draft } from "@/lib/pack";

export const PICKS_KEY = "berry-fuse-picks-v1";

export type PickOrigin = "manual" | "preset" | "shared";

export type PickMeta = {
  origin: PickOrigin;
  edited: boolean;
};

export type SelectionMethod = "manual" | "preset" | "modified preset" | "shared";

export function selectionCount(total: number): string {
  if (total === 1) return "1 can selected";
  return `${total} cans selected`;
}

export function selectionLabel(total: number, size: number): string {
  if (total <= 0) return "Pick your first flavor.";
  if (total === 1) return "You've picked a favorite!";
  if (total >= size) return size === 6 ? "Your six is ready!" : `Your ${size} is ready!`;
  return "Looking good! Add more or share your picks.";
}

/** Share opens once there is at least one can, and the plus control stops at the pack size. */
export function canSharePicks(total: number, size: number): boolean {
  return total >= 1 && total <= size;
}

export function modalHeadline(total: number): string {
  if (total === 1) return "You've got a favorite!";
  if (total === 2) return "A perfect pair!";
  if (total >= 6) return "Your six looks good!";
  return "Your picks look good!";
}

export function emptyPickMeta(): PickMeta {
  return { origin: "manual", edited: false };
}

export function touchPickMeta(meta: PickMeta): PickMeta {
  if (meta.origin === "manual") return emptyPickMeta();
  return { origin: meta.origin, edited: true };
}

export function resolveSelectionMethod(meta: PickMeta): SelectionMethod {
  if (meta.origin === "preset" && meta.edited) return "modified preset";
  if (meta.origin === "preset") return "preset";
  if (meta.origin === "shared" && !meta.edited) return "shared";
  return "manual";
}

export function usedOneOfEach(meta: PickMeta): boolean {
  return meta.origin === "preset";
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

function sameMultiset(draft: Draft, order: readonly string[]): boolean {
  const tallies = new Map<string, number>();
  for (const slug of order) tallies.set(slug, (tallies.get(slug) ?? 0) + 1);
  const keys = new Set<string>([...Object.keys(draft), ...tallies.keys()]);
  for (const key of keys) {
    if ((draft[key] ?? 0) !== (tallies.get(key) ?? 0)) return false;
  }
  return true;
}

/** Catalog order. Used when a saved six has counts and no selection order. */
export function orderFromCounts(draft: Draft, slugs: readonly string[]): string[] {
  const order: string[] = [];
  for (const slug of slugs) {
    const count = draft[slug] ?? 0;
    for (let index = 0; index < count; index += 1) order.push(slug);
  }
  return order;
}

export function parsePickOrder(
  raw: string | null,
  draft: Draft,
  slugs: readonly string[],
  packSize: number,
): string[] {
  const fallback = orderFromCounts(draft, slugs);
  if (!raw) return fallback;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return fallback;
  }
  if (!data || typeof data !== "object") return fallback;
  const order = (data as { order?: unknown }).order;
  if (!Array.isArray(order) || order.length > packSize) return fallback;
  if (!order.every((item) => typeof item === "string" && slugs.includes(item))) return fallback;
  if (!sameMultiset(draft, order)) return fallback;
  return [...order];
}

export function padSlots(order: readonly string[], packSize: number): Array<string | null> {
  const slots: Array<string | null> = order.slice(0, packSize);
  while (slots.length < packSize) slots.push(null);
  return slots;
}

export function draftFromOrder(order: readonly string[], catalog: readonly string[]): Draft {
  const draft = emptyDraft(catalog);
  for (const slug of order) {
    if (slug in draft) draft[slug] += 1;
  }
  return draft;
}

export function parsePickMeta(raw: string | null): PickMeta {
  const fallback = emptyPickMeta();
  if (!raw) return fallback;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return fallback;
  }
  if (!data || typeof data !== "object") return fallback;
  const origin = (data as { origin?: unknown }).origin;
  const edited = (data as { edited?: unknown }).edited;
  if (origin !== "manual" && origin !== "preset" && origin !== "shared") return fallback;
  return { origin, edited: edited === true };
}

export function serializePicks(draft: Draft, order?: readonly string[], meta?: PickMeta): string {
  const payload: { version: 1; counts: Draft; order?: string[]; origin?: PickOrigin; edited?: boolean } = {
    version: 1,
    counts: draft,
  };
  if (order && sameMultiset(draft, order)) payload.order = [...order];
  if (meta) {
    payload.origin = meta.origin;
    payload.edited = meta.edited;
  }
  return JSON.stringify(payload);
}

export function addPick(
  draft: Draft,
  order: readonly string[],
  slug: string,
  packSize: number,
): { draft: Draft; order: string[] } {
  const next = increment(draft, slug, packSize);
  if (next === draft) return { draft, order: [...order] };
  return { draft: next, order: [...order, slug] };
}

export function removePick(
  draft: Draft,
  order: readonly string[],
  slug: string,
): { draft: Draft; order: string[] } {
  const next = decrement(draft, slug);
  if (next === draft) return { draft, order: [...order] };
  const index = order.lastIndexOf(slug);
  if (index < 0) return { draft: next, order: [...order] };
  return { draft: next, order: order.filter((_, itemIndex) => itemIndex !== index) };
}

export function removePickAt(
  draft: Draft,
  order: readonly string[],
  index: number,
): { draft: Draft; order: string[] } {
  const slug = order[index];
  if (!slug) return { draft, order: [...order] };
  const next = decrement(draft, slug);
  if (next === draft) return { draft, order: [...order] };
  return { draft: next, order: order.filter((_, itemIndex) => itemIndex !== index) };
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

export function writePicks(draft: Draft, order?: readonly string[], meta?: PickMeta): void {
  const raw = serializePicks(draft, order, meta);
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
