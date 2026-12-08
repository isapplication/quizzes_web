import { describe, expect, it } from "vitest";
import { practiceLine, SET_TEMPLATE, sourceLine } from "../../lib/standardSets";

describe("standard sets", () => {
  it("shows the set and its licence note under a standard's text", () => {
    expect(sourceLine({ code: "M.1", text: "Add fractions", setName: "Grade 5 maths", licenceNote: null })).toBe("Grade 5 maths");
    expect(sourceLine({ code: "M.1", text: "Add fractions", setName: "Common Core", licenceNote: "Used under licence." }))
      .toBe("Common Core. Used under licence.");
  });

  it("tells the teacher who got the practice", () => {
    expect(practiceLine({ code: "ABC", title: "Practice: M.1", students: 1, questions: 8 }))
      .toBe("“Practice: M.1” is assigned to 1 student: 8 questions. Only those students see it.");
    expect(practiceLine({ code: "ABC", title: "Practice: M.1, M.2", students: 4, questions: 12 })).toContain("4 students: 12 questions");
  });

  it("has a template with the header the API reads", () => {
    expect(SET_TEMPLATE.split("\n")[0]).toBe("code,parent_code,grade_band,text");
  });
});
