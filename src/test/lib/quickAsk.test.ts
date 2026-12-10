import { describe, expect, it } from "vitest";
import { draftBody, EXIT_TICKET_PROMPTS, exitTicketQuestions, quickEditorQuestion, quickProblem, quickTitle } from "../../lib/quickAsk";

describe("ask the class, one click (gap 15)", () => {
  it("makes a one-answer question a quiz question with the right answer marked", () => {
    const q = quickEditorQuestion({ text: " Is 7 prime? ", answers: ["Yes", "", "No"], right: [0] });
    expect(q.type).toBe("QUIZ");
    expect(q.text).toBe("Is 7 prime?");
    expect(q.choices).toEqual(["Yes", "No"]);
    expect(q.correctIndexes).toEqual([0]);
    expect(q.timeLimitSeconds).toBe(30);
  });

  it("follows the right marks when an empty box sits before the right answer", () => {
    const q = quickEditorQuestion({ text: "Pick", answers: ["", "A", "B"], right: [2] });
    expect(q.choices).toEqual(["A", "B"]);
    expect(q.correctIndexes).toEqual([1]);
  });

  it("is a multi-select with several right answers and a poll with none", () => {
    expect(quickEditorQuestion({ text: "Q", answers: ["a", "b", "c"], right: [0, 2] }).type).toBe("MULTI_SELECT");
    const poll = quickEditorQuestion({ text: "Q", answers: ["a", "b"], right: [] });
    expect(poll.type).toBe("POLL");
    expect(poll.correctIndexes).toEqual([]);
  });

  it("says what is missing before it is asked", () => {
    expect(quickProblem({ text: "", answers: ["a", "b"], right: [0] })).toBe("Write the question.");
    expect(quickProblem({ text: "Q", answers: ["a", ""], right: [0] })).toBe("Give at least two answers.");
    expect(quickProblem({ text: "Q", answers: ["a", "b"], right: [0] })).toBeNull();
    expect(quickProblem({ text: "Q", answers: ["a", "b"], right: [] })).toBeNull();
  });

  it("titles the quiz by its question and keeps the title short", () => {
    expect(quickTitle("Is 7 prime?")).toBe("Quick question: Is 7 prime?");
    const long = quickTitle("x".repeat(200));
    expect(long.length).toBeLessThanOrEqual(120);
    expect(long.endsWith("...")).toBe(true);
  });

  it("builds the exit ticket as a scale and two open answers that the editor accepts", () => {
    const qs = exitTicketQuestions();
    expect(qs.map((q) => q.type)).toEqual(["SCALE", "OPEN_ENDED", "OPEN_ENDED"]);
    expect(qs.map((q) => q.text)).toEqual([...EXIT_TICKET_PROMPTS]);
    const body = draftBody("Exit ticket", "Other", 5, qs);
    expect(body.questions).toHaveLength(3);
    expect(body.questions[0].type).toBe("SCALE");
  });
});
