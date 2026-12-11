import { describe, expect, it } from "vitest";
import { endOfRun, partGroups, partsOf, partText } from "../../lib/questionParts";

const A = { title: "The water cycle", text: "Water rises, cools and falls." };
const B = { title: "A map", text: "North is up." };

describe("multi-part questions (gap 17)", () => {
  it("groups consecutive questions that share a stem into parts", () => {
    expect(partsOf([A, A, A])).toEqual([{ part: 1, of: 3 }, { part: 2, of: 3 }, { part: 3, of: 3 }]);
  });

  it("leaves a question on its own, or without a stem, out of any run", () => {
    expect(partsOf([A, null, undefined, { title: "", text: " " }, B])).toEqual([null, null, null, null, null]);
  });

  it("keeps two different runs apart and counts each from 1", () => {
    expect(partsOf([A, A, B, B, B])).toEqual([
      { part: 1, of: 2 }, { part: 2, of: 2 }, { part: 1, of: 3 }, { part: 2, of: 3 }, { part: 3, of: 3 },
    ]);
  });

  it("does not join the same stem when another question sits between", () => {
    expect(partsOf([A, B, A])).toEqual([null, null, null]);
  });

  it("ignores spaces around a stem when comparing", () => {
    expect(partsOf([A, { title: " The water cycle ", text: "Water rises, cools and falls.\n" }])).toEqual([
      { part: 1, of: 2 }, { part: 2, of: 2 },
    ]);
  });

  it("says Part 2 of 3 and finds where a new part goes", () => {
    expect(partText({ part: 2, of: 3 })).toBe("Part 2 of 3");
    expect(endOfRun([A, A, A, B], 0)).toBe(2);
    expect(endOfRun([A, A, A, B], 1)).toBe(2);
    expect(endOfRun([A, B], 0)).toBe(0);
  });

  it("adds up each multi-part question's parts in results (Part run P1)", () => {
    const rows = [
      { number: 1, text: "Alone", answered: 4, correct: 4 },
      { number: 2, text: "River 1", answered: 4, correct: 3, stats: { part: 1, of: 2 } },
      { number: 3, text: "River 2", answered: 4, correct: 1, stats: { part: 2, of: 2 } },
      { number: 4, text: "Map 1", answered: 0, correct: 0, stats: { part: 1, of: 2 } },
      { number: 5, text: "Map 2", answered: 0, stats: { part: 2, of: 2 } },
    ];
    expect(partGroups(rows)).toEqual([
      { numbers: [2, 3], first: "River 1", right: 4, answered: 8, percent: 50 },
      { numbers: [4, 5], first: "Map 1", right: 0, answered: 0, percent: 0 },
    ]);
    expect(partGroups([{ number: 1, text: "x", answered: 1, correct: 1, stats: null }])).toEqual([]);
  });
});
