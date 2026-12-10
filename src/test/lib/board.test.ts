import { describe, expect, it } from "vitest";
import { boardPoint, canAddPoint, MAX_POINTS, MAX_STROKES, pointCount, strokePath } from "../../lib/board";

describe("whiteboard rules", () => {
  it("maps a pointer onto whole numbers 0 to 1000 and clamps the edges", () => {
    expect(boardPoint(150, 75, 300, 300)).toEqual([500, 250]);
    expect(boardPoint(-20, 999, 300, 300)).toEqual([0, 1000]);
    expect(boardPoint(5, 5, 0, 0)).toEqual([1000, 1000]);
  });
  it("counts points and stops at the server's limits", () => {
    expect(pointCount([[1, 1, 2, 2], [3, 3]])).toBe(3);
    const full = Array.from({ length: MAX_STROKES }, () => [1, 1]);
    expect(canAddPoint(full, true)).toBe(false);
    expect(canAddPoint(full, false)).toBe(true);
    expect(canAddPoint([Array(MAX_POINTS * 2).fill(1)], false)).toBe(false);
  });
  it("draws a stroke as a path and a lone point as a dot", () => {
    expect(strokePath([0, 0, 10, 10, 20, 5])).toBe("M0 0L10 10L20 5");
    expect(strokePath([7, 8])).toBe("M7 8l0.1 0");
    expect(strokePath([])).toBe("");
  });
});
