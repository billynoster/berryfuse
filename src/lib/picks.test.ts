import { describe, expect, it } from "vitest";
import { slugs } from "@/lib/catalog";
import { emptyDraft, increment } from "@/lib/pack";
import { parsePicks, selectionLabel, serializePicks } from "@/lib/picks";

describe("flavor picks", () => {
  it("describes progress without treating six as an order", () => {
    expect(selectionLabel(0, 6)).toBe("0 of 6 selected");
    expect(selectionLabel(3, 6)).toBe("Choose three more");
    expect(selectionLabel(5, 6)).toBe("Choose one more");
    expect(selectionLabel(6, 6)).toBe("Your six are ready!");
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
});
