import { describe, expect, it } from "vitest";
import { TEST_SIZES, testLine } from "../../lib/standardSets";

describe("practice test", () => {
  it("offers sizes inside the API's range", () => {
    expect(Math.min(...TEST_SIZES)).toBe(10);
    expect(Math.max(...TEST_SIZES)).toBe(30);
  });
  it("tells the teacher it is for the whole class, in test mode", () => {
    const text = testLine({ code: "ABC", title: "Practice test: M.1", students: 24, questions: 20 });
    expect(text).toContain("24 students");
    expect(text).toContain("no right or wrong");
    expect(testLine({ code: "ABC", title: "T", students: 1, questions: 10 })).toContain("1 student)");
  });
});
