import { describe, expect, it } from "vitest";
import { emptyQuestion, problems, statusText, toSubmission, type WrittenQuestion } from "../../lib/studentQuestions";

function written(patch: Partial<WrittenQuestion> = {}): WrittenQuestion {
  return { ...emptyQuestion(), text: "Which planet is closest to the Sun?", ...patch };
}

describe("toSubmission: the form as the API takes it", () => {
  it("drops blank rows and trims what is left", () => {
    const sent = toSubmission(written({ answers: ["  Mercury ", "Venus", "", "  "], correctRow: 0 }));
    expect(sent.choices).toEqual(["Mercury", "Venus"]);
    expect(sent.text).toBe("Which planet is closest to the Sun?");
  });

  it("follows the right answer to its new place when an earlier row was left blank", () => {
    const sent = toSubmission(written({ answers: ["Mercury", "Venus", "", "Mars"], correctRow: 3 }));
    expect(sent.choices).toEqual(["Mercury", "Venus", "Mars"]);
    expect(sent.correctIndex).toBe(2);
  });

  it("marks no right answer when the student has not chosen one", () => {
    expect(toSubmission(written({ answers: ["Mercury", "Venus", "", ""] })).correctIndex).toBe(-1);
  });
});

describe("problems: what the student is told before sending", () => {
  const ready = written({ answers: ["Mercury", "Venus", "", ""], correctRow: 0 });

  it("says nothing about a question that is ready", () => {
    expect(problems(ready)).toEqual([]);
  });

  it("asks for the question itself", () => {
    expect(problems(written({ ...ready, text: "   " }))).toContain("Write your question in the first box.");
  });

  it("asks for a shorter question", () => {
    expect(problems(written({ ...ready, text: "x".repeat(121) })))
      .toContain("Your question is 121 characters. Shorten it to 120 or fewer.");
  });

  it("asks for at least two answers", () => {
    expect(problems(written({ ...ready, answers: ["Mercury", "", "", ""] })))
      .toContain("Write at least 2 answers to choose between.");
  });

  it("asks for the right answer to be marked", () => {
    expect(problems(written({ ...ready, correctRow: null }))).toContain("Mark which answer is the right one.");
  });

  it("refuses two answers that are the same", () => {
    expect(problems(written({ ...ready, answers: ["Venus", " Venus ", "", ""] })))
      .toContain("Two answers are the same. Make every answer different.");
  });

  it("asks for a shorter answer and a shorter explanation", () => {
    expect(problems(written({ ...ready, answers: ["x".repeat(76), "Venus", "", ""] })))
      .toContain("Each answer can be up to 75 characters. Shorten the long one.");
    expect(problems(written({ ...ready, explanation: "x".repeat(161) })))
      .toContain("Your explanation is 161 characters. Shorten it to 160 or fewer.");
  });
});

describe("statusText: what became of a question the student sent", () => {
  it("reads the teacher's reason when there is one", () => {
    expect(statusText({ status: "PENDING", decisionNote: null })).toBe("Waiting for your teacher");
    expect(statusText({ status: "APPROVED", decisionNote: null })).toBe("Your teacher used it");
    expect(statusText({ status: "REJECTED", decisionNote: "Next term" })).toBe("Not used: Next term");
    expect(statusText({ status: "REJECTED", decisionNote: null })).toBe("Your teacher did not use it");
  });
});
