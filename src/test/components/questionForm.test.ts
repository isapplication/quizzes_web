import { describe, expect, it } from "vitest";
import { needsAgeConfirm } from "../../lib/questionTypes";

describe("age gate on free-text types (New gaps run N18)", () => {
  it("asks for Brainstorm, Word cloud and Open-ended in Kindergarten through Grade 2", () => {
    expect(needsAgeConfirm("BRAINSTORM", 0)).toBe(true);
    expect(needsAgeConfirm("WORD_CLOUD", 2)).toBe(true);
    expect(needsAgeConfirm("OPEN_ENDED", 1)).toBe(true);
  });

  it("does not ask for grade 3 and up, other types, or when the grade is unknown", () => {
    expect(needsAgeConfirm("BRAINSTORM", 3)).toBe(false);
    expect(needsAgeConfirm("QUIZ", 0)).toBe(false);
    expect(needsAgeConfirm("BRAINSTORM", undefined)).toBe(false);
  });
});
