import { describe, expect, it } from "vitest";
import { MAX_WORK, workList, workText } from "../../lib/workNote";

describe("show your work (gap 22)", () => {
  it("trims a note and allows it empty (to take it away)", () => {
    expect(workText("  5 + 3 = 8  ")).toEqual({ ok: true, text: "5 + 3 = 8" });
    expect(workText("   ")).toEqual({ ok: true, text: "" });
  });

  it("refuses a note over the limit, in words", () => {
    expect(workText("x".repeat(MAX_WORK)).ok).toBe(true);
    const r = workText("x".repeat(MAX_WORK + 1));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.problem).toMatch(/1000/);
  });

  it("lists a student's notes in question order and drops empty or odd ones", () => {
    expect(workList({ "3": "third", "1": "first", "2": "  ", x: "odd", "0": "zero" })).toEqual([[1, "first"], [3, "third"]]);
    expect(workList(null)).toEqual([]);
    expect(workList(undefined)).toEqual([]);
  });
});
