import { describe, expect, it } from "vitest";
import { graphAlt, pointText, pointToGraph, rangeProblem, ticks } from "../../lib/graphPaper";

const r = { xMin: -5, xMax: 5, yMin: -5, yMax: 5 };

describe("graph paper for a graphing question", () => {
  it("accepts a sensible grid and refuses the rest in plain words", () => {
    expect(rangeProblem(r)).toBeNull();
    expect(rangeProblem({ ...r, xMin: 1.5 })).toContain("whole numbers");
    expect(rangeProblem({ ...r, xMax: -5 })).toContain("higher than it starts");
    expect(rangeProblem({ xMin: 0, xMax: 41, yMin: 0, yMax: 5 })).toContain("at most 40");
    expect(rangeProblem({ xMin: 0, xMax: 5, yMin: 990, yMax: 1001 })).toContain("-1000 and 1000");
  });
  it("marks every unit on a short axis and fewer on a long one", () => {
    expect(ticks(-2, 2)).toEqual([-2, -1, 0, 1, 2]);
    expect(ticks(0, 20)).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20]);
    expect(ticks(-20, 20)).toEqual([-20, -15, -10, -5, 0, 5, 10, 15, 20]);
  });
  it("describes the grid for a screen reader", () => {
    expect(graphAlt(r)).toBe("A coordinate grid with x from -5 to 5 and y from -5 to 5.");
  });
  it("turns a pin on the picture into a graph point, with y going up", () => {
    expect(pointToGraph(0.5, 0.5, r)).toEqual({ x: 0, y: 0 });
    expect(pointToGraph(0, 0, r)).toEqual({ x: -5, y: 5 });
    expect(pointToGraph(1, 1, r)).toEqual({ x: 5, y: -5 });
    expect(pointText(pointToGraph(0.8, 0.3, r))).toBe("(3, 2)");
  });
});
