import { describe, expect, it } from "vitest";
import { ITEM_ART, itemPieces, lockedText } from "../../lib/avatarItems";

describe("avatar items", () => {
  it("has art for each of the API's items and nothing for others", () => {
    expect(Object.keys(ITEM_ART).sort()).toEqual(["GOAL_FLAG", "LEAF_CROWN", "ROCKET_PACK", "SCHOLAR_CAP", "SPROUT", "STAR_BADGE"]);
    expect(itemPieces("SPROUT").length).toBeGreaterThan(0);
    expect(itemPieces(null)).toEqual([]);
    expect(itemPieces("NOPE")).toEqual([]);
  });
  it("uses only the theme's colour slots", () => {
    const slots = new Set(["a1", "a2", "a3", "a4", "a5", "a6", "ink", "paper"]);
    for (const pieces of Object.values(ITEM_ART)) {
      for (const p of pieces) {
        for (const slot of [p.fill, p.stroke]) if (slot) expect(slots.has(slot)).toBe(true);
      }
    }
  });
  it("says how to earn a locked item", () => {
    expect(lockedText({ key: "A", name: "Sprout", how: "Reach level 2.", unlocked: false })).toBe("Sprout: Reach level 2.");
    expect(lockedText({ key: "A", name: "Sprout", how: "Reach level 2.", unlocked: true })).toBe("Sprout: earned.");
  });
});
