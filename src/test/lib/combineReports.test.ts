import { describe, expect, it } from "vitest";
import { columnAverages, combine, combinedCsv, percentOf } from "../../lib/combineReports";

const at = (name: string, correct: number, scored: number, guest = false) =>
  ({ name, guest, score: 0, correct, scored, questions: scored, finishedAt: "2026-12-01T10:00:00Z" });

describe("combined reports", () => {
  it("turns an attempt into a percent of the questions that count", () => {
    expect(percentOf(at("A", 3, 4))).toBe(75);
    expect(percentOf(at("A", 0, 0))).toBeNull();
  });

  it("makes a row per student with a column per assignment and the average of those done", () => {
    const rows = combine([
      { title: "One", attempts: [at("Asha", 4, 4), at("Ben", 2, 4)] },
      { title: "Two", attempts: [at("asha ", 2, 4)] },
    ]);
    expect(rows.map((r) => r.name)).toEqual(["Asha", "Ben"]);
    expect(rows[0].percents).toEqual([100, 50]);
    expect(rows[0].average).toBe(75);
    expect(rows[1].percents).toEqual([50, null]);
    expect(rows[1].done).toBe(1);
    expect(columnAverages(rows, 2)).toEqual([75, 50]);
  });

  it("keeps a student's best try and reports an empty column as null", () => {
    const rows = combine([{ title: "One", attempts: [at("Cy", 1, 4), at("Cy", 3, 4)] }, { title: "Two", attempts: [] }]);
    expect(rows[0].percents).toEqual([75, null]);
    expect(columnAverages(rows, 2)).toEqual([75, null]);
  });

  it("writes a csv that is safe to open in a spreadsheet", () => {
    const rows = combine([{ title: "Week, 1", attempts: [at("=SUM(A1)", 1, 2)] }]);
    const csv = combinedCsv(["Week, 1"], rows);
    expect(csv.split("\r\n")[0]).toBe('Student,"Week, 1",Average,Done');
    expect(csv.split("\r\n")[1]).toBe("'=SUM(A1),50,50,1 of 1");
  });
});
