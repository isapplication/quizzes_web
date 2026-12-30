import type { GameSuggestions } from "./gameFit";
import { api } from "./api";
import { english, type Say } from "./say";
import { type EditorQuestion, QTYPE_LABEL, type QType } from "./questionTypes";

/** A story is a quiz of pages (slides) and check questions, read from top to bottom. */
export type QuizKind = "QUIZ" | "STORY";

export interface QuizSummary {
  quizId: string;
  title: string;
  subject: string;
  grade: number;
  course: string | null;
  standard: string | null;
  /** LIBRARY: a teacher's copy of a library quiz ("Edit a copy"). BANK: the retired per-school bank copies. */
  source: "BANK" | "AI" | "MANUAL" | "LIBRARY";
  status: string;
  bankRef: string | null;
  ownerUserId: string | null;
  /** The published version; null for a quiz that has only a draft so far. */
  versionId: string | null;
  questionCount: number;
  playableCount: number;
  updatedAt: string;
  /** For a copy of a library quiz: which one, and which of its versions was copied. */
  originLibraryQuizId: string | null;
  originVersionNo: number | null;
  /** New gaps run N9/N11: the owner shares this with every other teacher and admin of the school. */
  shared: boolean;
  /** New gaps run N38: pinned to the top of the owner's "My quizzes", for quick access. */
  pinned: boolean;
  /** Missing from an older server: a quiz. */
  kind?: QuizKind;
}

export interface QuestionView {
  id: string;
  position: number;
  type: QType;
  text: string;
  timeLimitSeconds: number;
  choices: string[];
  correctIndex: number;
  /** Every right choice: a multi-select's several, the one of a quiz or true/false; none for a poll. */
  correctIndexes?: number[];
  explanation: string | null;
  visual: string | null;
  answer: Record<string, unknown>;
  playableLive: boolean;
  /** Wave 2f: the question's picture and each answer's picture, with signed addresses. */
  image?: { mediaId: string; alt: string; url?: string | null; width?: number | null; height?: number | null } | null;
  choiceImages?: ({ mediaId: string; alt: string; url?: string | null; width?: number | null; height?: number | null } | null)[] | null;
  /** The standard code the question covers, or null. */
  standard?: string | null;
}

export interface QuizView {
  quiz: QuizSummary;
  versionNo: number;
  aiModel: string | null;
  aiPromptVersion: string | null;
  questions: QuestionView[];
  /** The web page AI Studio drafted it from; the API sends it to staff only. */
  sourceUrl?: string | null;
  /** The games that suit it; null while suggestions are switched off. */
  suggestions?: GameSuggestions | null;
  /** Its own theme, when a game may be hosted in it. */
  theme?: { wall: string; glow: string } | null;
}

export const TYPE_LABEL: Record<QuestionView["type"], string> = { ...QTYPE_LABEL, QUIZ: "Quiz" };

export function gradeLabel(grade: number, say: Say = english): string {
  return grade === 0 ? say("Kindergarten") : say("Grade {n}", { n: grade });
}

export const SUBJECTS = ["ELA", "Math", "Science", "Social Studies", "Other"] as const;
export const TIMES = [5, 10, 20, 30, 45, 60, 90, 120];
export const POINTS: { value: number; label: string }[] = [
  { value: 1, label: "Standard points" },
  { value: 2, label: "Double points" },
  { value: 0, label: "No points" },
];

/** One question in the editor: the per-type shape and rules live in lib/questionTypes.ts. */
export type { EditorQuestion } from "./questionTypes";

/** What the editor opens: the draft if there is one, otherwise the published version. */
export interface Editing {
  quizId: string;
  title: string;
  subject: string;
  grade: number;
  status: string;
  source: string;
  published: boolean;
  unpublishedChanges: boolean;
  questions: EditorQuestion[];
  /** The name of the course it is filed under. */
  course?: string | null;
  /** The course just chosen in the editor; sent with a save, never received. */
  courseId?: string | null;
  /** Missing from an older server: a quiz. */
  kind?: QuizKind;
}

// ---- Slide import: a quiz made from a PowerPoint deck (build plan item 9)

/** What the Quiz API takes as a deck. The server checks all of this again. */
export const DECK = {
  accept: ".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation",
  type: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  maxBytes: 10 * 1024 * 1024,
  maxSlides: 50,
} as const;

/**
 * A plain-words problem with a file chosen as a deck, before anything is uploaded; null when it can go up. Each
 * message says what to do about it, because every other kind of presentation file saves as a .pptx.
 */
export function deckProblem(file: { name: string; size: number }): string | null {
  const name = file.name.toLowerCase();
  if (!name.endsWith(".pptx")) {
    if (name.endsWith(".ppt")) return "That is an older .ppt file. Open it in PowerPoint and save it as a .pptx file.";
    if (name.endsWith(".key")) return "That is a Keynote file. In Keynote, choose File, Export To, PowerPoint.";
    if (name.endsWith(".odp")) return "In your presentation program, save a copy as a .pptx file, then choose that.";
    if (name.endsWith(".pdf")) return "A PDF has no slides. Choose the PowerPoint deck it was made from.";
    return "Choose a PowerPoint .pptx file. From Google Slides, use File, Download, Microsoft PowerPoint (.pptx).";
  }
  if (file.size === 0) return "That file is empty. Choose a deck that has slides in it.";
  if (file.size > DECK.maxBytes) {
    return `That deck is ${(file.size / 1024 / 1024).toFixed(1)} MB. Decks up to 10 MB can be imported. Remove the`
      + " largest pictures or videos, or split it into two files.";
  }
  return null;
}

/** What the import made: the new quiz, how many slides it has, and how many of them kept a picture. */
export interface ImportedDeck {
  quizId: string;
  slides: number;
  pictures: number;
}

/** Sends the deck up and gets back a quiz of slides, saved as a draft for the teacher to add questions between. */
export function importSlides(file: File, subject: string, grade: number, courseId: string | null): Promise<ImportedDeck> {
  const body = new FormData();
  body.append("file", file);
  body.append("subject", subject);
  body.append("grade", String(grade));
  if (courseId) body.append("courseId", courseId);
  return api<ImportedDeck>("/api/v1/content/quizzes/import-slides", { method: "POST", body });
}

/** One slide's change when updating slides from a new deck. */
export interface SlideChange {
  slideNumber: number;
  kind: "NEW" | "REPLACED" | "REMOVED";
  newTitle: string | null;
  oldTitle: string | null;
}

/** What the update-slides endpoint returned (preview or applied). */
export interface SlideUpdate {
  applied: boolean;
  slidesInFile: number;
  slidesReplaced: number;
  questionsKept: number;
  changes: SlideChange[];
}

/** Sends the deck up against an existing quiz and returns the diff without saving anything. */
export function previewSlideUpdate(quizId: string, file: File): Promise<SlideUpdate> {
  const body = new FormData();
  body.append("file", file);
  body.append("confirm", "false");
  return api<SlideUpdate>(`/api/v1/content/quizzes/${quizId}/update-slides`, { method: "POST", body });
}

/** Sends the deck up, replaces the quiz's SLIDE questions with the new slides, and returns the result. */
export function applySlideUpdate(quizId: string, file: File): Promise<SlideUpdate> {
  const body = new FormData();
  body.append("file", file);
  body.append("confirm", "true");
  return api<SlideUpdate>(`/api/v1/content/quizzes/${quizId}/update-slides`, { method: "POST", body });
}
