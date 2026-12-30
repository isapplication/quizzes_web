import type { PlayQuestion } from "./assignments";
import { textSpeech } from "./math";
import { questionSpeech } from "./readAloud";

/** A story's page this student has passed; {@code correct} for a check question, null for a page. */
export interface StoryPage {
  question: PlayQuestion;
  correct: boolean | null;
}

/** Kindergarten to Grade 2 read with larger words and buttons, and "Read to me" in words on every page. */
export function isYoungReader(grade: number | null | undefined): boolean {
  return grade !== null && grade !== undefined && grade <= 2;
}

/** What "Read to me" says for a page: its title, its words, its longer text, and what its picture shows. */
export function pageSpeech(page: PlayQuestion): string {
  if (page.type !== "SLIDE") return questionSpeech(page.text, page.choices, page.choiceImages);
  return [page.title, page.text, page.passage?.text, page.image?.alt].map((words) => textSpeech(words ?? "").replace(/[.\s]+$/, "")).filter(Boolean).join(". ");
}

/** The pages with {@code more} after them, each place once: a page read here and also sent by the server counts once. */
export function withPages(pages: StoryPage[], more: StoryPage[]): StoryPage[] {
  const byPlace = new Map([...pages, ...more].map((p) => [p.question.index, p]));
  return [...byPlace.values()].sort((a, b) => a.question.index - b.question.index);
}
