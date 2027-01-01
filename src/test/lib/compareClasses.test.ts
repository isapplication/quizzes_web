import { describe, expect, it } from "vitest";
import { commonGroups, compareClasses } from "../../lib/compareClasses";

const a = (id: string, quizKey: string, classCode: string | null, title = "Fractions") =>
  ({ assignmentId: id, title, classCode, quizKey, finished: 3 });

describe("common assessments", () => {
  it("groups assignments of one quiz given to two or more classes", () => {
    const groups = commonGroups([a("1", "q1", "8A"), a("2", "q1", "8B"), a("3", "q2", "8A", "Other"), a("4", "q1", null), a("5", "q1", "8B")]);
    expect(groups).toHaveLength(1);
    expect(groups[0].assignments.map((x) => [x.classCode, x.assignmentId])).toEqual([["8A", "1"], ["8B", "5"]]);
  });

  it("ignores a quiz given to one class only, or with no class", () => {
    expect(commonGroups([a("1", "q1", "8A"), a("2", "q1", "8A")])).toEqual([]);
    expect(commonGroups([a("1", "q1", null), a("2", "q1", null)])).toEqual([]);
  });

  it("puts each class's average and each question's percent side by side", () => {
    const done = "2026-12-01T10:00:00Z";
    const out = compareClasses([
      { classCode: "8A", className: "Grade 8 A", attempts: [{ correct: 4, scored: 4, questions: 4, finishedAt: done }, { correct: 2, scored: 4, questions: 4, finishedAt: done }, { correct: 1, scored: 4, questions: 4, finishedAt: null }],
        questions: [{ number: 1, text: "Q1", answered: 2, percentCorrect: 100 }, { number: 2, text: "Q2", answered: 2, percentCorrect: 50 }] },
      { classCode: "8B", className: "Grade 8 B", attempts: [], questions: [{ number: 1, text: "Q1", answered: 0, percentCorrect: 0 }] },
    ]);
    expect(out.classes).toEqual([{ classCode: "8A", className: "Grade 8 A", finished: 2, average: 75 }, { classCode: "8B", className: "Grade 8 B", finished: 0, average: null }]);
    expect(out.questions).toEqual([{ number: 1, text: "Q1", percents: [100, null] }, { number: 2, text: "Q2", percents: [50, null] }]);
  });
});
