import { describe, expect, it } from "vitest";
import { countsFor, exampleOf, FORMAT_WORDS, type FormatId, formatsToShow, type OfferedFormat } from "../../lib/aiFormats";
import { draftKind, type ReviewItem, withNewDrafts } from "../../lib/aiStudio";
import { fromServer, toServer } from "../../lib/questionTypes";

const offer = (format: FormatId): OfferedFormat => ({ format, usualCount: 10, allowedTypes: ["QUIZ"], usualTypes: ["QUIZ"] });
const item = (text: string, closing = false): ReviewItem =>
  ({ position: closing ? null : 1, q: fromServer({ type: "QUIZ", text, choices: ["a", "b"], correctIndexes: [0] }), closing });
const texts = (items: ReviewItem[]) => items.map((i) => i.q.text);

describe("formats AI Studio offers", () => {
  it("shows what the API offers, in this page's order, and skips one it doesn't know", () => {
    const offered = [offer("DRILL"), offer("QUIZ"), { ...offer("QUIZ"), format: "ESSAY" as FormatId }];
    expect(formatsToShow(offered).map((f) => f.format)).toEqual(["QUIZ", "DRILL"]);
  });

  it("still offers a quiz and a lesson when the API is older than formats", () => {
    expect(formatsToShow(undefined).map((f) => f.format)).toEqual(["QUIZ", "LESSON"]);
  });

  it.each(Object.keys(FORMAT_WORDS) as FormatId[])("%s has three steps and an example that can be read", (format) => {
    expect(FORMAT_WORDS[format].how).toHaveLength(3);
    expect(toServer(exampleOf(format)).text).not.toBe("");
  });

  it("offers the format's usual count once, in order", () => {
    expect(countsFor(3, 3)).toEqual([3, 5, 10, 15]);
    expect(countsFor(6, 12)).toEqual([3, 5, 6, 10, 12, 15]);
  });

  it("is a lesson only when it has slides", () => {
    expect(draftKind("LESSON")).toBe("LESSON");
    expect(draftKind("EXIT_TICKET")).toBe("QUIZ");
  });
});

describe("the closing question stays last", () => {
  it("is added once, and stays after drafts that come later", () => {
    const first = withNewDrafts([], [item("one")], item("How sure?", true));
    expect(texts(first)).toEqual(["one", "How sure?"]);
    expect(texts(withNewDrafts(first, [item("two")], item("How sure?", true)))).toEqual(["one", "two", "How sure?"]);
  });

  it("isn't needed", () => {
    expect(texts(withNewDrafts([item("one")], [item("two")], null))).toEqual(["one", "two"]);
  });
});
