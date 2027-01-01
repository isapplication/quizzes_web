/** The shared IS Quiz library and a workspace's starter shelf (quiz-docs/docs/starter-library-plan.md). */

import type { GameSuggestions } from "./gameFit";
import type { MediaRef, Passage } from "./media";
import type { AnswerKey, PinArea, QType } from "./questionTypes";

export interface LibraryCard {
  libraryQuizId: string;
  title: string;
  courseId: string;
  courseName: string;
  grade: number;
  subject: string;
  unit: string | null;
  /**
   * AI: written by the IS Quiz library generator; BANK: from the original question bank (not re-checked yet);
   * SAMPLE: written by the generator's stand-in, for testing only.
   */
  origin: "AI" | "BANK" | "SAMPLE";
  versionId: string;
  versionNo: number;
  /** Visible questions only: a question several teachers reported is hidden while it's fixed. */
  questionCount: number;
  /** The slides between them, which are not questions. */
  slideCount?: number;
  visual: string | null;
  status: string;
  /** QUIZ: hosted live or assigned; ACTIVITY: done at each student's own pace, through an assignment only. */
  kind: "QUIZ" | "ACTIVITY";
  /** For an activity: MATCH (match the pairs), ORDER (put in order) or CARDS (flashcards); null for a quiz. */
  format: ActivityFormat | null;
}

export type ActivityFormat = "MATCH" | "ORDER" | "CARDS";

export const FORMAT_LABEL: Record<ActivityFormat, string> = {
  MATCH: "Match the pairs",
  ORDER: "Put in order",
  CARDS: "Flashcards",
};

/** "6 rounds" or "8 cards": what an activity is made of. */
export function partsLabel(card: Pick<LibraryCard, "format" | "questionCount" | "slideCount">): string {
  const n = card.questionCount;
  if (card.format === "CARDS") return n + (n === 1 ? " card" : " cards");
  if (card.format) return n + (n === 1 ? " round" : " rounds");
  const slides = card.slideCount ?? 0;
  return n + (n === 1 ? " question" : " questions") + (slides ? " · " + slides + (slides === 1 ? " slide" : " slides") : "");
}

export interface LibraryCourse {
  courseId: string;
  grade: number;
  subject: string;
  name: string;
  position: number;
  quizzes: number;
  /** The course picker's group, e.g. "Mathematics" or "World Languages". */
  subjectArea: string;
  /** The reader chose this course in My courses. */
  chosen: boolean;
}

export interface LibraryQuestion {
  questionId: string;
  position: number;
  type: QType | "MATCH" | "CARD";
  text: string;
  timeLimitSeconds: number;
  pointsMultiplier: number;
  choices: string[];
  correctIndex: number;
  /** Every right choice. */
  correctIndexes: number[];
  explanation: string | null;
  visual: string | null;
  benchmarkCode: string | null;
  /**
   * The type's own content and key: an activity round's MATCH {pairs: [[left, right]]}, PUZZLE {order: [...]} or CARD {back};
   * a question's answer key; a slide's {title, why}. A CATEGORISE question's labels and items are as they are stored: read
   * them with {@link answerKeyOf}.
   */
  payload: (AnswerKey & { pairs?: [string, string][]; back?: string; step?: number; title?: string; why?: boolean; areas?: PinArea[];
    passage?: Passage; solid?: unknown; categoryLabels?: string[]; items?: string[]; correctCategory?: Record<string, number> }) | null;
  image?: MediaRef | null;
}

/** A question's answer key as {@link keyText} reads it: a sorted item goes with the name of its category. */
export function answerKeyOf(question: Pick<LibraryQuestion, "payload">): AnswerKey | null {
  const { payload } = question;
  if (!payload?.categoryLabels) return payload;
  return {
    categories: payload.categoryLabels,
    catItems: (payload.items ?? []).map((text, place) => ({ text, category: payload.correctCategory?.[place] ?? -1 })),
  };
}

/** Whether the question at this place opens a text that the question before it did not have: the text is shown once. */
export function startsPassage(questions: Pick<LibraryQuestion, "payload">[], place: number): boolean {
  const text = questions[place].payload?.passage?.text;
  return !!text && text !== questions[place - 1]?.payload?.passage?.text;
}

export interface LibraryDetail {
  quiz: LibraryCard;
  questions: LibraryQuestion[];
  /** The games that suit it; null for an activity, or while suggestions are switched off. */
  suggestions?: GameSuggestions | null;
}

export interface LibraryPage {
  quizzes: LibraryCard[];
  more: boolean;
}

export interface Shelf {
  enabled: boolean;
  grade: number;
  quizzes: LibraryCard[];
  canShuffle: boolean;
}

export const REPORT_REASONS: { value: string; label: string }[] = [
  { value: "WRONG_ANSWER", label: "The marked answer is wrong" },
  { value: "UNCLEAR", label: "The question is unclear" },
  { value: "NOT_SUITABLE", label: "Not suitable for students" },
  { value: "OTHER", label: "Something else" },
];

/** What the card says about where a quiz came from. */
export function originLabel(origin: LibraryCard["origin"]): string {
  if (origin === "SAMPLE") return "Sample · test content";
  return origin === "AI" ? "AI-made" : "AI-made · not re-checked yet";
}
