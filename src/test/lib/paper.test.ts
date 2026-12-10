import { describe, expect, it } from "vitest";
import { parseTally, summarize, summaryText } from "../../lib/paper";

describe("paper mode tally", () => {
  it("reads card and letter lines in a few spellings, and keeps the last letter for a card", () => {
    const t = parseTally("1 a\n2B\n3, c\n\n 4 - d \n2 d", 10);
    expect([...t.seen.entries()]).toEqual([[1, "A"], [2, "D"], [3, "C"], [4, "D"]]);
    expect(t.problems).toEqual([]);
  });
  it("names the lines it cannot read and cards outside the set", () => {
    const t = parseTally("x\n11 a\n0 b\n5 e\n3 b", 10);
    expect(t.problems).toHaveLength(4);
    expect(t.problems[1]).toContain("card 11 is not in this set of 10");
    expect([...t.seen.keys()]).toEqual([3]);
  });
  it("counts the letters, the cards still missing and the percent right", () => {
    const t = parseTally("1 a\n2 b\n3 b\n4 b", 6);
    const s = summarize(t.seen, 6, "B");
    expect(s.counts).toEqual({ A: 1, B: 3, C: 0, D: 0 });
    expect(s.missing).toEqual([5, 6]);
    expect(s.percentRight).toBe(75);
    expect(summaryText(s, 6, "B")).toBe("4 of 6 cards counted. 3 chose B, the right answer (75%).");
  });
  it("says so when nothing is counted, and has no percent without a right answer", () => {
    const s = summarize(new Map(), 5, "A");
    expect(s.percentRight).toBeNull();
    expect(summaryText(s, 5, "A")).toBe("No cards counted yet.");
    expect(summarize(parseTally("1 a", 5).seen, 5, null).percentRight).toBeNull();
  });
});
