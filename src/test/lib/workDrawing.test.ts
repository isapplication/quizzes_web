import { describe, expect, it } from "vitest";
import { canAddWorkPoint, penWidth, toPicture, WORK_MAX_POINTS, WORK_MAX_STROKES } from "../../lib/workDrawing";

describe("the Show your work drawing (Part run P10)", () => {
  it("scales the board's points into the picture", () => {
    expect(toPicture([0, 0, 500, 1000], 800)).toEqual([[0, 0], [400, 800]]);
    expect(toPicture([10], 800)).toEqual([]);
    expect(penWidth(800)).toBe(6);
    expect(penWidth(100)).toBe(2);
  });

  it("stops at its own limits", () => {
    expect(canAddWorkPoint([], true)).toBe(true);
    const many = Array.from({ length: WORK_MAX_STROKES }, () => [1, 1]);
    expect(canAddWorkPoint(many, true)).toBe(false);
    expect(canAddWorkPoint(many, false)).toBe(true);
    expect(canAddWorkPoint([Array.from({ length: WORK_MAX_POINTS * 2 }, () => 1)], false)).toBe(false);
  });
});
