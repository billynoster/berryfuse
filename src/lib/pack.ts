export type Draft = Record<string, number>;

export function emptyDraft(slugs: readonly string[]): Draft {
  return Object.fromEntries(slugs.map((slug) => [slug, 0]));
}

export function draftTotal(draft: Draft): number {
  return Object.values(draft).reduce((sum, count) => sum + count, 0);
}

export function remainingSlots(draft: Draft, packSize: number): number {
  return Math.max(0, packSize - draftTotal(draft));
}

export function isExact(draft: Draft, packSize: number): boolean {
  return draftTotal(draft) === packSize;
}

export function increment(draft: Draft, slug: string, packSize: number): Draft {
  if (!(slug in draft) || draftTotal(draft) >= packSize) return draft;
  return { ...draft, [slug]: draft[slug] + 1 };
}

export function decrement(draft: Draft, slug: string): Draft {
  if (!draft[slug]) return draft;
  return { ...draft, [slug]: draft[slug] - 1 };
}

export function oneOfEach(slugs: readonly string[], packSize: number): Draft {
  const draft = emptyDraft(slugs);
  let remaining = packSize;
  for (const slug of slugs) {
    if (remaining <= 0) break;
    draft[slug] = 1;
    remaining -= 1;
  }
  return draft;
}

export function draftFromCounts(slugs: readonly string[], counts: Record<string, number>): Draft {
  const draft = emptyDraft(slugs);
  for (const slug of slugs) draft[slug] = counts[slug] ?? 0;
  return draft;
}

export function expandSlots(
  counts: Record<string, number>,
  slugs: readonly string[],
  packSize: number,
): Array<string | null> {
  const slots: Array<string | null> = [];
  for (const slug of slugs) {
    const count = counts[slug] ?? 0;
    for (let index = 0; index < count; index += 1) slots.push(slug);
  }
  while (slots.length < packSize) slots.push(null);
  return slots.slice(0, packSize);
}

/** Returns counts that sum to the pack size, or null when the mix is not sellable as a pack. */
export function normalizeCounts(
  counts: Record<string, number>,
  slugs: readonly string[],
  packSize: number,
): Record<string, number> | null {
  const next: Record<string, number> = {};
  let total = 0;
  for (const [slug, count] of Object.entries(counts)) {
    if (!slugs.includes(slug)) return null;
    if (!Number.isInteger(count) || count < 0) return null;
    if (count === 0) continue;
    next[slug] = count;
    total += count;
  }
  if (total !== packSize) return null;
  return next;
}
