import { describe, expect, it } from "vitest";
import { slugs } from "@/lib/catalog";
import { emptyDraft, increment } from "@/lib/pack";
import {
  addPick,
  canSharePicks,
  parsePickOrder,
  parsePicks,
  removePickAt,
  selectionCount,
  selectionLabel,
  serializePicks,
} from "@/lib/picks";

describe("flavor picks", () => {
  it("describes one to six picks and keeps share disabled at zero", () => {
    expect(selectionCount(0)).toBe("0 cans selected");
    expect(selectionCount(1)).toBe("1 can selected");
    expect(selectionCount(3)).toBe("3 cans selected");
    expect(selectionLabel(0, 6)).toBe("Pick your first flavor.");
    expect(selectionLabel(1, 6)).toBe("You've picked a favorite!");
    expect(selectionLabel(2, 6)).toBe("Looking good! Add more or share your picks.");
    expect(selectionLabel(5, 6)).toBe("Looking good! Add more or share your picks.");
    expect(selectionLabel(6, 6)).toBe("Your six is ready!");
    expect(canSharePicks(0, 6)).toBe(false);
    expect(canSharePicks(1, 6)).toBe(true);
    expect(canSharePicks(6, 6)).toBe(true);
    expect(canSharePicks(7, 6)).toBe(false);
    for (let total = 0; total <= 6; total += 1) {
      const text = `${selectionCount(total)} ${selectionLabel(total, 6)}`.toLowerCase();
      expect(text).not.toContain("preview only");
      expect(text).not.toContain("vintage orchard");
    }
  });

  it("stops at six cans and allows duplicates", () => {
    let state = { draft: emptyDraft(slugs), order: [] as string[] };
    for (let count = 0; count < 6; count += 1) {
      state = addPick(state.draft, state.order, "blackberry-lime", 6);
    }
    expect(state.order).toEqual(Array.from({ length: 6 }, () => "blackberry-lime"));
    const stopped = addPick(state.draft, state.order, "strawberry-hibiscus", 6);
    expect(stopped.draft).toBe(state.draft);
    expect(stopped.order).toEqual(state.order);
  });

  it("drops invalid stored picks and keeps a valid six", () => {
    expect(parsePicks("nope", slugs, 6)).toEqual(emptyDraft(slugs));
    expect(parsePicks(JSON.stringify({ version: 1, counts: { "not-a-flavor": 6 } }), slugs, 6)).toEqual(
      emptyDraft(slugs),
    );
    let draft = emptyDraft(slugs);
    draft = increment(draft, "blackberry-lime", 6);
    draft = increment(draft, "blackberry-lime", 6);
    const parsed = parsePicks(serializePicks(draft), slugs, 6);
    expect(parsed["blackberry-lime"]).toBe(2);
  });

  it("keeps the order cans were added and still reads older counts", () => {
    let state = { draft: emptyDraft(slugs), order: [] as string[] };
    state = addPick(state.draft, state.order, "raspberry-peach", 6);
    state = addPick(state.draft, state.order, "blackberry-lime", 6);
    state = addPick(state.draft, state.order, "raspberry-peach", 6);
    const raw = serializePicks(state.draft, state.order);
    const draft = parsePicks(raw, slugs, 6);
    expect(parsePickOrder(raw, draft, slugs, 6)).toEqual([
      "raspberry-peach",
      "blackberry-lime",
      "raspberry-peach",
    ]);
    const removed = removePickAt(draft, state.order, 0);
    expect(removed.order).toEqual(["blackberry-lime", "raspberry-peach"]);
    expect(removed.draft["raspberry-peach"]).toBe(1);

    const legacy = JSON.stringify({
      version: 1,
      counts: { "blackberry-lime": 1, "cranberry-orange": 1 },
    });
    const legacyDraft = parsePicks(legacy, slugs, 6);
    expect(parsePickOrder(legacy, legacyDraft, slugs, 6)).toEqual(["blackberry-lime", "cranberry-orange"]);
    expect(parsePickOrder(JSON.stringify({ version: 1, counts: legacyDraft, order: ["nope"] }), legacyDraft, slugs, 6)).toEqual([
      "blackberry-lime",
      "cranberry-orange",
    ]);
  });
});
