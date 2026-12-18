import { describe, expect, it } from "vitest";
import { sheetProblem } from "../../lib/sheetImport";

describe("the spreadsheet a teacher chooses", () => {
  it("accepts .xlsx and .csv, whatever the letter case", () => {
    expect(sheetProblem({ name: "Unit 3.XLSX", size: 9000 })).toBeNull();
    expect(sheetProblem({ name: "unit3.csv", size: 120 })).toBeNull();
  });
  it("says how to turn another kind of file into one it reads", () => {
    expect(sheetProblem({ name: "old.xls", size: 10 })).toContain("save it as .xlsx");
    expect(sheetProblem({ name: "q.numbers", size: 10 })).toContain("Export To, Excel");
    expect(sheetProblem({ name: "q.pdf", size: 10 })).toContain("Download the template");
    expect(sheetProblem({ name: "q.txt", size: 10 })).toContain("Google Sheets");
  });
  it("refuses an empty file and one over 2 MB, with the size", () => {
    expect(sheetProblem({ name: "q.csv", size: 0 })).toContain("empty");
    expect(sheetProblem({ name: "q.xlsx", size: 3 * 1024 * 1024 })).toContain("3.0 MB");
  });
});
