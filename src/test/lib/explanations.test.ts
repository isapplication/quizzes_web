import { describe, expect, it } from "vitest";
import { applyExplanations, explanationsNotice, type ExplanationsProposed } from "../../lib/aiStudio";
import { blank } from "../../lib/questionTypes";

function question(text: string, explanation: string | null) {
  return { ...blank("QUIZ"), text, explanation };
}

describe("applyExplanations: proposals land in the editor for review (Part item L1)", () => {
  it("fills only the questions at the proposed positions", () => {
    const qs = [question("A", null), question("B", null), question("C", null)];
    const { questions, filled } = applyExplanations(qs, [{ position: 0, explanation: "Because A." }, { position: 2, explanation: "Because C." }]);
    expect(filled).toBe(2);
    expect(questions.map((q) => q.explanation)).toEqual(["Because A.", null, "Because C."]);
  });

  it("never overwrites an explanation the teacher wrote meanwhile", () => {
    const qs = [question("A", "Mine."), question("B", "   ")];
    const { questions, filled } = applyExplanations(qs, [{ position: 0, explanation: "AI." }, { position: 1, explanation: "AI two." }]);
    expect(filled).toBe(1);
    expect(questions[0].explanation).toBe("Mine.");
    expect(questions[1].explanation).toBe("AI two.");
  });

  it("ignores a position that is no longer there", () => {
    const { questions, filled } = applyExplanations([question("A", null)], [{ position: 5, explanation: "x" }]);
    expect(filled).toBe(0);
    expect(questions[0].explanation).toBeNull();
  });
});

describe("explanationsNotice", () => {
  const base: ExplanationsProposed = { runId: "r", mode: "LIVE", model: "m", proposals: [], asked: 3, missing: 0 };
  it("tells the teacher to review before publishing", () => {
    expect(explanationsNotice(3, base)).toMatch(/wrote 3 explanations\. Read each one before you publish/);
    expect(explanationsNotice(1, base)).toMatch(/wrote 1 explanation\./);
  });
  it("says what was left for another run and when the text is a sample", () => {
    expect(explanationsNotice(2, { ...base, missing: 4, mode: "SAMPLE" })).toMatch(/4 questions were left for another run.*sample explanations/);
  });
});
