import { describe, expect, it } from "vitest";
import { SPARK, SPARK_MINUTES, isSpark } from "../../lib/spark";

describe("a spark (gap 68)", () => {
  it("is five minutes, shuffled, with late joining on", () => {
    expect(SPARK_MINUTES).toBe(5);
    expect(SPARK).toEqual({ endMinutes: "5", shuffle: true, lateJoin: true });
  });

  it("is recognised only when all three settings match", () => {
    expect(isSpark(SPARK)).toBe(true);
    expect(isSpark({ ...SPARK, endMinutes: " 5 " })).toBe(true);
    expect(isSpark({ ...SPARK, endMinutes: "10" })).toBe(false);
    expect(isSpark({ ...SPARK, endMinutes: "" })).toBe(false);
    expect(isSpark({ ...SPARK, shuffle: false })).toBe(false);
    expect(isSpark({ ...SPARK, lateJoin: false })).toBe(false);
  });
});
