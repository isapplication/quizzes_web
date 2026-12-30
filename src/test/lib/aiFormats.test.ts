import { describe, expect, it } from "vitest";
import { countsFor, exampleOf, FORMAT_WORDS, type FormatId, formatsToShow, type OfferedFormat, takesSource, getsSolutions } from "../../lib/aiFormats";
import { draftKind, type ReviewItem, sameText, withEdit, withNewDrafts } from "../../lib/aiStudio";
import { changeType, fromServer, toServer } from "../../lib/questionTypes";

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

  it("copies questions only from a file, photos or text; the others take any source", () => {
    const sources = ["TOPIC", "TEXT", "WIKIPEDIA", "WEB", "PDF", "PHOTOS"] as const;
    expect(sources.filter((s) => takesSource("FROM_FILE", s))).toEqual(["TEXT", "PDF", "PHOTOS"]);
    expect(sources.filter((s) => takesSource("SCENARIO", s))).toHaveLength(6);
  });

  it("promises worked solutions only where the API writes them", () => {
    expect(getsSolutions("DRILL", "Math")).toBe(true);
    expect(getsSolutions("DRILL", "Language Arts")).toBe(false);
    expect((["SPOT_ERROR", "SCENARIO", "CHECK_WORK", "FROM_FILE"] as const).some((f) => getsSolutions(f, "Math"))).toBe(false);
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

describe("questions about the same text", () => {
  const about = (title: string): ReviewItem => ({ position: 1, q: fromServer({ type: "TRUE_FALSE", text: "Is it right?",
    choices: ["True", "False"], correctIndexes: [0], payload: { passage: { title, text: "Some work" } } }) });
  const items = [about("One"), about("One"), about("Two"), item("alone")];
  const titles = (list: ReviewItem[]) => list.map((i) => i.q.payload.passage?.title);

  it("are found from any of them", () => {
    expect(sameText(items, 0)).toEqual([0, 1]);
    expect(sameText(items, 1)).toEqual([0, 1]);
    expect(sameText(items, 2)).toEqual([2]);
    expect(sameText(items, 3)).toEqual([3]);
  });

  it("all get the text when it is edited in one of them", () => {
    const edited = withEdit(items, 1, { payload: { ...items[1].q.payload, passage: { title: "New", text: "Other work" } } });
    expect(titles(edited)).toEqual(["New", "New", "Two", undefined]);
  });

  it("all follow when the text is emptied and typed again, even with another question moved between them", () => {
    const moved = [items[0], items[2], items[1]];
    const emptied = withEdit(moved, 0, { payload: { passage: null } });
    const typed = withEdit(emptied, 0, { payload: { passage: { title: "", text: "Again" } } });
    expect(typed.map((i) => i.q.payload.passage?.text)).toEqual(["Again", "Some work", "Again"]);
    expect(titles(typed)).toEqual(["", "Two", ""]);
  });

  it("change on their own in every other way", () => {
    expect(texts(withEdit(items, 0, { text: "Changed" }))).toEqual(["Changed", "Is it right?", "Is it right?", "alone"]);
  });

  it("keep the text when the question's type changes", () => {
    expect(changeType(items[0].q, "QUIZ").payload.passage?.title).toBe("One");
  });
});
