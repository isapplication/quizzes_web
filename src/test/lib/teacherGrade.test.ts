import { describe, expect, it } from "vitest";
import { earnedText, gradeRequest, MAX_NOTE, MAX_SCORE } from "../../lib/teacherGrade";

describe("a teacher's own score (gap 21)", () => {
  it("sends a whole-number score with a trimmed note", () => {
    expect(gradeRequest(" 750 ", "  right method ")).toEqual({ ok: true, body: { score: 750, note: "right method" } });
  });

  it("sends no note when the note is empty", () => {
    expect(gradeRequest("0", "   ")).toEqual({ ok: true, body: { score: 0, note: null } });
  });

  it("takes the hand-set score back when the score is empty", () => {
    expect(gradeRequest("", "left over")).toEqual({ ok: true, body: { score: null, note: null } });
  });

  it("refuses text, decimals and negatives in plain words", () => {
    for (const bad of ["abc", "7.5", "-3", "1e3"]) {
      const r = gradeRequest(bad, "");
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.problem).toMatch(/whole number/);
    }
  });

  it("refuses a score or note over the limit", () => {
    expect(gradeRequest(String(MAX_SCORE + 1), "").ok).toBe(false);
    expect(gradeRequest(String(MAX_SCORE), "").ok).toBe(true);
    expect(gradeRequest("5", "x".repeat(MAX_NOTE + 1)).ok).toBe(false);
    expect(gradeRequest("5", "x".repeat(MAX_NOTE)).ok).toBe(true);
  });

  it("shows the earned score only beside a hand-set one", () => {
    expect(earnedText(null)).toBeNull();
    expect(earnedText(undefined)).toBeNull();
    expect(earnedText(800)).toBe("Earned 800");
    expect(earnedText(0)).toBe("Earned 0");
  });
});
