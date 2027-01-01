import { describe, expect, it } from "vitest";
import { type PaperSheetsView, pressChoice, printedRows, questionsOn, strangeSheet, toCheck } from "@/lib/paperSheets";

const question = (number: number, many = false) => ({ number, text: "Question " + number, visual: null, many, choices: ["a", "b", "c"], image: null, choiceImages: [], passage: null });
const CODE = "1aaaaaabbbbbbbbccc";
const view: PaperSheetsView = {
  title: "Planets", batch: "Grade 8 B", questions: [question(1), question(2, true), question(4)], leftOut: [],
  sheets: [{ code: CODE, name: "Student One", rows: [1, 4], done: "NO" }],
};

describe("a student's own sheet", () => {
  it("has only the questions of that student, with the numbers of the results page", () => {
    expect(printedRows(questionsOn(view.sheets[0], view))).toEqual([{ number: 1, choices: 3, many: false }, { number: 4, choices: 3, many: false }]);
  });
});

describe("a sheet the page has no student for", () => {
  it("says whether it is another assignment's, an older print or a student who left", () => {
    expect(strangeSheet("1ffffffbbbbbbbbccc", view.sheets)).toContain("another assignment");
    expect(strangeSheet("1aaaaaabbbbbbbbddd", view.sheets)).toContain("printed before the questions changed");
    expect(strangeSheet("1aaaaaaffffffffccc", view.sheets)).toContain("not in this assignment's batch");
  });
});

describe("checking a row", () => {
  it("stays open until the teacher decides", () => {
    expect(toCheck([{ marked: [1], doubt: "FAINT" }, { marked: [], doubt: null }])).toEqual([{ marked: [1], settled: false }, { marked: [], settled: true }]);
  });

  it("keeps one answer where one is asked, and takes it away when pressed again", () => {
    expect(pressChoice({ marked: [0, 2], settled: false }, 2, false)).toEqual({ marked: [2], settled: true });
    expect(pressChoice({ marked: [2], settled: true }, 0, false).marked).toEqual([0]);
    expect(pressChoice({ marked: [2], settled: true }, 2, false).marked).toEqual([]);
  });

  it("adds and removes answers where several are right, in order", () => {
    expect(pressChoice({ marked: [2], settled: true }, 0, true).marked).toEqual([0, 2]);
    expect(pressChoice({ marked: [0, 2], settled: true }, 0, true).marked).toEqual([2]);
  });
});
