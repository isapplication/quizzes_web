import { describe, expect, it } from "vitest";
import { shelfLine } from "../../lib/reviewShelf";

describe("due for review shelf (P18)", () => {
  it("stays hidden until enough is due", () => {
    expect(shelfLine({ due: 0, min: 3 })).toBeNull();
    expect(shelfLine({ due: 2, min: 3 })).toBeNull();
  });
  it("says how many are due", () => {
    expect(shelfLine({ due: 7, min: 3 })).toBe("7 questions you met before are due for review. Answer them again to keep them fresh.");
  });
});
