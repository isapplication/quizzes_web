import { describe, expect, it } from "vitest";
import { commentProblem, countText, MAX_COMMENT } from "../../lib/discussion";

describe("discussion board (gap 23)", () => {
  it("accepts a plain short comment", () => {
    expect(commentProblem("I counted on from 3")).toBeNull();
    expect(commentProblem("x".repeat(MAX_COMMENT))).toBeNull();
  });

  it("refuses an empty or too long comment, in words", () => {
    expect(commentProblem("   ")).toMatch(/Write something/);
    expect(commentProblem("x".repeat(MAX_COMMENT + 1))).toMatch(/300/);
  });

  it("refuses links of every common kind", () => {
    for (const bad of ["see https://example.com", "go to www.example.com", "ftp://host/file", "HTTP://X.COM"]) {
      expect(commentProblem(bad)).toMatch(/Links/);
    }
  });

  it("counts comments in words", () => {
    expect(countText(0)).toBe("No comments yet");
    expect(countText(1)).toBe("1 comment");
    expect(countText(4)).toBe("4 comments");
  });
});
