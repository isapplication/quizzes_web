import { describe, expect, it } from "vitest";
import { erasureLabel, readPeriod, studentDataFileName } from "../../lib/privacy";

describe("privacy helpers", () => {
  it("says when a student will be erased", () => {
    expect(erasureLabel("2026-12-15T09:00:00Z", "en-GB")).toBe("on 15 Dec 2026");
    expect(erasureLabel(null)).toBe("soon");
    expect(erasureLabel("not a date")).toBe("soon");
  });

  it("names the export after the student in plain letters", () => {
    const day = new Date("2026-12-08T10:00:00Z");
    expect(studentDataFileName("Lina Élise", day)).toBe("lina-elise-data-2026-12-08.zip");
    expect(studentDataFileName("ريم", day)).toBe("student-data-2026-12-08.zip");
    expect(studentDataFileName("../../etc", day)).toBe("etc-data-2026-12-08.zip");
  });

  it("reads a period: empty is the product's, never longer", () => {
    expect(readPeriod("", 30, "days")).toEqual({ value: null });
    expect(readPeriod(" 7 ", 30, "days")).toEqual({ value: 7 });
    expect(readPeriod("31", 30, "days")).toEqual({ error: "Choose 1 to 30 days, or leave it empty for 30." });
    expect(readPeriod("0", 13, "months")).toHaveProperty("error");
    expect(readPeriod("2.5", 13, "months")).toHaveProperty("error");
  });
});
