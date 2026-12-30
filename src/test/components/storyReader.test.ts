import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PassedPages, StoryEnd } from "@/components/StoryReader";
import type { PlayQuestion, PlayState } from "@/lib/assignments";
import { isYoungReader, pageSpeech, type StoryPage, withPages } from "@/lib/story";

const place = (index: number, more: Partial<PlayQuestion> = {}) => ({
  index, total: 3, type: "SLIDE", text: "Words " + index, title: "Page title " + index, visual: null, choices: [], items: [], left: [], right: [],
  back: null, ...more,
}) as PlayQuestion;
const page = (index: number, correct: boolean | null = null, more: Partial<PlayQuestion> = {}): StoryPage => ({ question: place(index, more), correct });

describe("reading a story", () => {
  it("keeps every page once and in order, whether it was turned here or sent by the server", () => {
    const both = withPages([page(2), page(0)], [page(0), page(1, true)]);
    expect(both.map((p) => p.question.index)).toEqual([0, 1, 2]);
    expect(both[1].correct).toBe(true);
  });

  it("reads a page's title, words, longer text and picture aloud, and a check question with its answers", () => {
    expect(pageSpeech(place(0, { title: "The fox", text: "A fox.", passage: { title: "", text: "It ran." }, image: { mediaId: "m", alt: "A red fox", url: "/x" } as PlayQuestion["image"] })))
      .toBe("The fox. A fox. It ran. A red fox");
    expect(pageSpeech(place(1, { type: "QUIZ", title: null, text: "Who ran?", choices: ["The fox", "The hen"] }))).toBe("Who ran?. Answer 1: The fox. Answer 2: The hen");
  });

  it("gives the youngest readers the larger page", () => {
    expect([0, 2, 3, null, undefined].map(isYoungReader)).toEqual([true, true, false, false, false]);
  });

  it("shows the pages passed, with how a check question went in words", () => {
    const html = renderToStaticMarkup(createElement(PassedPages, {
      pages: [page(0), page(1, true, { type: "TRUE_FALSE", text: "It ran?" }), page(2, false, { type: "TRUE_FALSE", text: "It flew?" })],
      young: false, loading: false, error: null, onRetry: () => undefined,
    }));
    expect(html).toContain("Page title 0");
    expect(html).toContain("You got this right");
    expect(html).toContain("Not quite right");
    expect(html.match(/<li>/g)).toHaveLength(3);
  });

  it("keeps what was read when the rest cannot be loaded", () => {
    const html = renderToStaticMarkup(createElement(PassedPages, {
      pages: [page(0)], young: false, loading: false, error: "IS Quiz could not load the pages you have read. Please try again.", onRetry: () => undefined,
    }));
    expect(html).toContain("role=\"alert\"");
    expect(html).toContain("Try again");
    expect(html).toContain("Page title 0");
  });

  it("ends without a mark when nothing was scored", () => {
    const end = (scored: number, correct: number) => renderToStaticMarkup(createElement(StoryEnd, { state: { scored, correct } as PlayState, justFinished: false, signedIn: false }));
    expect(end(0, 0)).toContain("You finished this story");
    expect(end(0, 0)).not.toContain("check questions right");
    expect(end(4, 3)).toContain("3 of 4 check questions right");
  });
});
