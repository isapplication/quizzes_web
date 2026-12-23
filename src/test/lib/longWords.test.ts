import { describe, expect, it } from "vitest";
import { hasLongWord } from "@/lib/longWords";

describe("hasLongWord", () => {
  it("keeps short answers side by side, however many words they have", () => {
    expect(hasLongWord(["Yes", "No", "The cat sat on the mat", "3 / 4"])).toBe(false);
    expect(hasLongWord([])).toBe(false);
  });
  it("stacks the answers when one word would not fit beside its shape", () => {
    expect(hasLongWord(["Simile", "Personification"])).toBe(true);
  });
  it("counts the parts of a word that can already break", () => {
    expect(hasLongWord(["well-known", "north/south"])).toBe(false);
  });
  it("counts letters, not code units", () => {
    expect(hasLongWord(["😀😀😀😀😀"])).toBe(false);
  });
});
