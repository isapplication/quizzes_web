import { describe, expect, it } from "vitest";
import { dpaBlocks, erasureLabel, publicPrivacyPath, readPeriod, shortDate, studentDataFileName } from "../../lib/privacy";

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

describe("privacy page helpers", () => {
  it("builds the public path from the school code", () => {
    expect(publicPrivacyPath("demo-school")).toBe("/s/demo-school/privacy");
    expect(publicPrivacyPath("a b/c")).toBe("/s/a%20b%2Fc/privacy");
  });

  it("writes a short date, or nothing", () => {
    expect(shortDate("2026-12-08T10:00:00Z", "en-GB")).toBe("8 Dec 2026");
    expect(shortDate(null)).toBe("");
    expect(shortDate("nope")).toBe("");
  });

  it("reads the agreement's headings, paragraphs and numbered items", () => {
    const blocks = dpaBlocks([
      "# Data processing agreement",
      "",
      "**Draft outline.** Not in force",
      "yet.",
      "",
      "1. **Who is who.** The school decides;",
      "   Quizplayo processes.",
      "2. Plain item.",
    ].join("\n"));
    expect(blocks.map((b) => b.kind)).toEqual(["heading", "para", "item", "item"]);
    expect(blocks[1].spans).toEqual([{ text: "Draft outline.", bold: true }, { text: " Not in force yet.", bold: false }]);
    expect(blocks[2].spans.map((s) => s.text).join("")).toBe("Who is who. The school decides; Quizplayo processes.");
    expect(blocks[3].spans).toEqual([{ text: "Plain item.", bold: false }]);
  });

  it("keeps an unclosed ** as text and HTML as text", () => {
    expect(dpaBlocks("a **b")[0].spans).toEqual([{ text: "a ", bold: false }, { text: "**b", bold: false }]);
    expect(dpaBlocks("<script>x</script>")[0].spans).toEqual([{ text: "<script>x</script>", bold: false }]);
  });
});
