import { describe, expect, it } from "vitest";
import { DECK, deckProblem } from "../../lib/content";

/**
 * Slide import (build plan item 9): the browser says no to a file the server would refuse anyway, and every message
 * tells the teacher how to get a .pptx out of what they have, because every presentation program can save one.
 */
describe("deckProblem", () => {
  const deck = (name: string, size = 1024) => ({ name, size });

  it("takes a .pptx of a sensible size, whatever the case of its name", () => {
    expect(deckProblem(deck("The water cycle.pptx"))).toBeNull();
    expect(deckProblem(deck("LESSON 4.PPTX"))).toBeNull();
    expect(deckProblem(deck("deck.pptx", DECK.maxBytes))).toBeNull();
  });

  it("says how to convert each other kind of presentation file", () => {
    expect(deckProblem(deck("old.ppt"))).toContain("save it as a .pptx file");
    expect(deckProblem(deck("talk.key"))).toContain("Keynote");
    expect(deckProblem(deck("slides.odp"))).toContain(".pptx");
    expect(deckProblem(deck("handout.pdf"))).toContain("PDF");
    expect(deckProblem(deck("notes.docx"))).toContain("Google Slides");
  });

  it("refuses an empty file and one that is too large, saying what to do", () => {
    expect(deckProblem(deck("deck.pptx", 0))).toContain("empty");
    expect(deckProblem(deck("deck.pptx", DECK.maxBytes + 1))).toContain("10 MB");
    expect(deckProblem(deck("deck.pptx", 24 * 1024 * 1024))).toContain("24.0 MB");
  });
});
