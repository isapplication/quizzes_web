import { describe, expect, it } from "vitest";
import { QTYPE_HELP } from "../../lib/questionHelp";
import { LIMITS, QTYPES, QTYPE_LABEL } from "../../lib/questionTypes";

describe("question type help", () => {
  it("has an entry for every question type, so a new type can't ship without one", () => {
    expect(QTYPES.length).toBe(19);
    for (const t of QTYPES) {
      const h = QTYPE_HELP[t];
      expect(h, QTYPE_LABEL[t]).toBeDefined();
      expect(h.does.trim(), t).not.toBe("");
      expect(h.steps.length, t).toBeGreaterThan(0);
      expect(h.rules.length, t).toBeGreaterThan(0);
      expect(h.example.trim(), t).not.toBe("");
      expect(h.scoring.text.trim(), t).not.toBe("");
    }
  });

  it("reads its numbers from LIMITS, so it never disagrees with the save check", () => {
    const fill = QTYPE_HELP.FILL_BLANKS.rules.join(" ");
    expect(fill).toContain(`at most ${LIMITS.maxBlanks}`);
    expect(fill).toContain(`${LIMITS.blankAccepted} answers of ${LIMITS.blank}`);
    expect(QTYPE_HELP.QUIZ.rules[0]).toContain(`${LIMITS.minChoices} to ${LIMITS.maxChoices}`);
    expect(QTYPE_HELP.PUZZLE.rules[0]).toContain(`${LIMITS.minItems} to ${LIMITS.maxItems}`);
    expect(QTYPE_HELP.CATEGORISE.rules[0]).toContain(`${LIMITS.minCategories} to ${LIMITS.maxCategories}`);
  });

  it("states how points work in the same terms as the type's one-line hint", () => {
    expect(QTYPE_HELP.MULTI_SELECT.scoring.label).toBe("Partial points");
    expect(QTYPE_HELP.POLL.scoring.label).toBe("No points");
    expect(QTYPE_HELP.TRUE_FALSE.scoring.label).toBe("Full points");
  });
});
