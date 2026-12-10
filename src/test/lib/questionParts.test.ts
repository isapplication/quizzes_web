import { describe, expect, it } from "vitest";
import { endOfRun, partsOf, partText } from "../../lib/questionParts";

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
});
