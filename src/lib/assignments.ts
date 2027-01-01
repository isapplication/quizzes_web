/** Assignments: a quiz done at each student's own pace, by link or for a class (starter-library plan, Step 3a). */
import type { SkillResults } from "./skillGames/report";
import { pageTag } from "./pageTag";
import type { SkillChecked, SkillGameShown } from "./skillGames/round";
import { english, type Say } from "./say";
import type { ReportQuestion } from "@/components/QuestionResult";
import type { ArcadeTurn, ArcadeWorld, Game } from "@/lib/arcade";
import type { PuzzleTurn, PuzzleView } from "./soloPuzzle";
import type { QuestionAudio, ShownPicture } from "@/lib/media";
import type { ShownBrand } from "@/lib/me";
import type { AnswerKey, Pick } from "@/lib/questionTypes";

/** G1a: a student's power-up allowance for the current attempt. */
export interface PowerUpState {
  available: string[];
  used: string[];
  active: string | null;
}

export interface AssignmentSummary {
  assignmentId: string;
  code: string;
  /** The address students open. */
  link: string;
  title: string;
  classCode: string | null;
  /** The name people read for it; missing on an older server. */
  className?: string | null;
  requireSignIn: boolean;
  dueAt: string | null;
  closedAt: string | null;
  /** Students can start or carry on now. */
  open: boolean;
  started: number;
  finished: number;
  createdAt: string;
  /** Each student gets their own order of questions and answers (missing from an older server). */
  shuffle?: boolean;
  /** Practice (Wave 3): a question answered not fully right comes back at the end, up to 2 more times. */
  practice?: boolean;
  /** Done after this many questions right (null: when the questions run out). */
  targetCorrect?: number | null;
  /** The share of the questions to get right, 1 to 100; wrong ones come back until it is reached (practice only). */
  targetAccuracy?: number | null;
  /** How many attempts one signed-in student may make, 1 to 10 (1 from an older server). */
  maxAttempts?: number;
  /** Arcade (V64): the game students play as they answer, and the answers between build breaks (missing: none). */
  game?: Game;
  breakEvery?: number;
  /** The schedule (gap 2): when students can start; late work taken after the due time; open only because of that. */
  opensAt?: string;
  allowLate?: boolean;
  late?: boolean;
  /** Hand in at the end (gap 4): students skip, go back and change answers, and it is marked when they hand in. */
  handIn?: boolean;
  /** Test mode (gap 14): a plain formal assessment, handed in at the end, with a focus check (missing from an older server). */
  testMode?: boolean;
  /** Redemption (gap 16): a missed question comes back once at the end, for half credit (missing from an older server). */
  redemption?: boolean;
  /** Gap 29: which quiz it is of (so assignments of one quiz can be compared across classes). */
  quizKey?: string;
  /** Read as a story, page after page (missing from an older server). */
  story?: boolean;
}

/**
 * An assignment's goals in words, for the teacher: "Done after 5 right · 80% accuracy goal · 2 attempts each", or
 * null when it has none of them (the plain assignment every teacher knows).
 */
export function goalText(a: { targetCorrect?: number | null; targetAccuracy?: number | null; maxAttempts?: number }): string | null {
  const parts = [
    a.targetCorrect ? "Done after " + a.targetCorrect + " right" : null,
    a.targetAccuracy ? a.targetAccuracy + "% accuracy goal" : null,
    a.maxAttempts && a.maxAttempts > 1 ? a.maxAttempts + " attempts each" : null,
  ];
  return parts.filter(Boolean).join(" · ") || null;
}

export interface AssignmentResults {
  assignment: AssignmentSummary;
  /**
   * {@code correct} of {@code scored}: the questions that count towards "right" (not polls, slides or flashcards);
   * {@code cardsKnown} of {@code cards}: the flashcards the student knew.
   */
  attempts: { name: string; guest: boolean; score: number; correct: number; answered: number; questions: number;
    startedAt: string; finishedAt: string | null; scored?: number; cards?: number; cardsKnown?: number;
    /** Right at any try: a practice assignment's "right by the third try" (else the same as correct). */
    rightInTheEnd?: number;
    /** A game assignment: how many things the student built in their world ("Oasis: 6 of 8 built"); else null. */
    built?: number | null;
    /** What that is out of: things to build, or the goal in Cube Lines and Tower (0: none). */
    builtOf?: number | null;
    /** Finished after the due time (an assignment that takes late work; missing from an older server). */
    late?: boolean;
    /** Test mode (gap 14): how many times the student left the page while the test was going. */
    focusLost?: number;
    /** Gap 21: the attempt's id (to set a score by hand); with a hand-set score, `score` is the teacher's and `earnedScore` the student's. */
    attemptId?: string; earnedScore?: number | null; teacherNote?: string | null;
    /** Gap 22: what the student wrote about how they got each answer, by question number (from 1). */
    work?: Record<string, string>;
    /** Gaps 19, 20, 22: what the student added to each question, by question number (from 1): AUDIO, VIDEO or PHOTO. */
    recordings?: Record<string, string>;
    /** Part run P16: the questions (from 1) that needed a recording and have none; only once finished. */
    recordingsMissing?: number[];
    /** New gaps run N31: the student's own note on why the hand-in is late; null unless they left one. */
    lateNote?: string | null;
    /** New gaps run N32: how many times a question came back and was answered again (practice/redemption only). */
    retries?: number;
    /** The teacher saved this work from the student's paper answer sheet. */
    onPaper?: boolean;
    /** The student's skill games; null for a quiz without one. */
    skill?: SkillResults | null }[];
  /** Per type, as a live game's report (slides left out, polls not counted); first tries only. */
  questions: (ReportQuestion & { rightInTheEnd?: number })[];
  /** The students in its class, for "18 of 24 finished"; null without a class. */
  classSize?: number | null;
}

/** A student's own: {@code status} NOT_STARTED, IN_PROGRESS or DONE. */
/**
 * How an attempt went, in words: "5 of 5 right", "knew 6 of 8 cards", both for a mix, or null when nothing is scored
 * and there are no cards (only polls or slides), so no screen says "0 of 0 right".
 */
export function rightText(r: { correct: number | null; scored?: number | null; cards?: number | null;
  cardsKnown?: number | null; questions?: number }, say: Say = english): string | null {
  const cards = r.cards ?? 0;
  const scored = r.scored ?? r.questions ?? 0;
  const knew = cards > 0 ? say("knew {n} of {total} cards", { n: r.cardsKnown ?? 0, total: cards }) : null;
  const right = scored > 0 ? say("{n} of {total} right", { n: r.correct ?? 0, total: scored }) : null;
  return [right, knew].filter(Boolean).join(" · ") || null;
}

export interface MyAssignment {
  code: string;
  title: string;
  classCode: string | null;
  dueAt: string | null;
  open: boolean;
  status: "NOT_STARTED" | "IN_PROGRESS" | "DONE";
  score: number | null;
  correct: number | null;
  questions: number;
  /** Once started: the questions that count towards "right", and the flashcards known (missing from an older server). */
  scored?: number | null;
  cards?: number | null;
  cardsKnown?: number | null;
  /** Open, not finished, and due within 24 hours (missing from an older server). */
  dueSoon?: boolean;
  /** Past its due time and still taking late work (missing from an older server). */
  late?: boolean;
  /** New gaps run N6: present once finished, so the student can review their own marked answers. */
  assignmentId?: string;
  attemptId?: string;
  /** Read as a story, page after page (missing from an older server). */
  story?: boolean;
}

export interface PlayInfo {
  code: string;
  title: string;
  workspaceName: string;
  brand: ShownBrand;
  questions: number;
  dueAt: string | null;
  /** LATE: past the due time, still taking late work. */
  state: "OPEN" | "CLOSED" | "NOT_YET" | "LATE";
  /** When it opens (the page says so before then; missing from an older server). */
  opensAt?: string;
  joinAs: "SIGNED_IN" | "GUEST" | "SIGN_IN_FIRST";
  name: string | null;
  signInUrl: string | null;
  /** Arcade (V64): the game played while answering, so the start screen can say so (missing: none). */
  game?: Game;
  /** Test mode (gap 14): the start screen says it is a test and that the teacher is told if the student leaves the page. */
  testMode?: boolean;
  /** Read as a story, page after page, and the grade it is written for (missing from an older server). */
  story?: boolean;
  grade?: number | null;
}

export interface PlayQuestion {
  index: number;
  total: number;
  type: string;
  text: string;
  visual: string | null;
  choices: string[];
  /** PUZZLE: the items to put in order, shuffled. */
  items: string[];
  /** MATCH: the left side in order, and the right side shuffled. */
  left: string[];
  right: string[];
  /** CARD: the back of the card. */
  back: string | null;
  /** Wave 1b: how it is answered (from the type when missing), the slider's scale, and a slide's title. */
  pick?: Pick;
  slider?: { min: number; max: number; step: number; unit?: string } | null;
  title?: string | null;
  /** CATEGORISE: the categories and the items shuffled; answered by the items' shown places. LABEL_DIAGRAM (gap 7):
   *  the same, the labels as items and the spots' numbers as categories, with each spot's place on the picture. */
  categorise?: { categories: string[]; items: string[]; spots?: { x: number; y: number }[] } | null;
  /** Wave 2e: a scale's ends and labels; a free-text question's longest answer. */
  scale?: { min: number; max: number; lowLabel?: string; highLabel?: string } | null;
  maxLength?: number | null;
  /** Wave 2f: the question's picture and each answer's picture (null where an answer has none), with signed addresses;
   *  Wave 2h: {@code reveal} when the picture uncovers in steps. */
  image?: (ShownPicture & { reveal?: boolean }) | null;
  choiceImages?: (ShownPicture | null)[] | null;
  /** Wave 2g: a slide's YouTube clip, played on the student's device. */
  video?: { id: string; start?: number | null; end?: number | null } | null;
  /** Gap 5: the question's sound clip, with its signed link (or removed). */
  audio?: QuestionAudio | null;
  /** Gap 11: a passage of text beside the question (any type). */
  passage?: { title?: string; text: string; part?: number; of?: number } | null;
  /** Turn and find: the 3D object beside the question (lib/solids.ts). */
  solid?: unknown;
  /** SKILL_GAME: the game, its level without the secret, and this student's round so far. */
  game?: SkillGameShown;
  /** 1, or 2 or 3 when a practice assignment brings the question back. */
  tryNumber?: number;
}

export interface PlayState {
  /** Only when a new key was made: the device keeps it to carry on. */
  attemptKey: string | null;
  title: string;
  name: string;
  answered: number;
  total: number;
  score: number;
  correct: number;
  finished: boolean;
  question: PlayQuestion | null;
  /** New gaps run N31: not finished and past the due time, taking late work — a hand-in now would be late. */
  late?: boolean;
  /** The share of the whole quiz, once a quiz with skill games is finished: its stars. */
  percent?: number | null;
  /** The questions that count towards "right": not polls, slides or flashcards. Missing from an older server. */
  scored?: number;
  /** The attempt's flashcards, and how many the student knew. */
  cards?: number;
  cardsKnown?: number;
  /** The assignment finishes after this many right, so the screen counts towards it; null when it has no goal. */
  targetCorrect?: number | null;
  /** The questions right at any try: what the goal counts (the same as correct outside a practice assignment). */
  rightInTheEnd?: number;
  /** Once finished: how many more attempts this signed-in student may start. Null for a guest, who is not counted. */
  attemptsLeft?: number | null;
  /** Arcade (V64): the attempt's world, kept on the server; null when the assignment has no game. */
  arcade?: ArcadeWorld | null;
  /** Cube Lines and Tower: the student's own board, kept on the server; null in any other assignment. */
  puzzle?: PuzzleView | null;
  /** G1a: the attempt's power-up allowance; null for K–2 or assignments without an economy grade profile. */
  powerUpState?: PowerUpState | null;
  /**
   * Hand in at the end (gap 4): the question shown is the one the student is on, at any place; saved lists the places
   * with a saved answer; draft is the saved answer to the question shown, or null.
   */
  handIn?: boolean;
  /** Test mode (gap 14): the student is told nothing of right or wrong, so a finished test has no score to show. */
  testMode?: boolean;
  saved?: number[];
  draft?: { answer?: Record<string, unknown>; matches?: number[] } | null;
  /** Part run P2: when this attempt's time runs out (a test with a time limit), or null. */
  endsAt?: string | null;
  /** Part run P5: once finished, whether the teacher lets students play the mini-game. */
  miniGame?: boolean;
  /** Part run P16: the places (from 0) whose question needs a recording, and those that have one. */
  recordingRequired?: number[];
  recorded?: number[];
  /** Read as a story: the pages passed stay above the one being read (missing from an older server). */
  story?: boolean;
}

/** Hand in at the end (gap 4): each question's verdict in order (their state is null), and the finished attempt. */
export interface HandedIn {
  state: PlayState;
  answers: (Omit<Answered, "state"> & { state: null })[];
}

/** One line of the review screen before handing in (gap 4): a question's place, from 0, and whether it has an answer. */
export interface ReviewRow {
  index: number;
  saved: boolean;
}

/** The review screen's rows: every question of the attempt, saved or skipped. */
export function reviewRows(total: number, saved: number[] | undefined): ReviewRow[] {
  const done = new Set(saved ?? []);
  return Array.from({ length: total }, (_, index) => ({ index, saved: done.has(index) }));
}

/**
 * What the review screen says above Hand in: every question answered, or how many are skipped and that they count as
 * wrong. "All 8 answered. You can still change any of them." / "2 of 8 skipped: they count as wrong if you hand in now."
 */
export function handInText(total: number, saved: number[] | undefined, say: Say = english): string {
  const skipped = total - new Set(saved ?? []).size;
  if (skipped <= 0) return say("All {total} answered. You can still change any of them before you hand in.", { total });
  return say(skipped === 1 ? "{n} of {total} skipped: it counts as wrong if you hand in now."
    : "{n} of {total} skipped: they count as wrong if you hand in now.", { n: skipped, total });
}

/** Where to go after saving question {@code index}: the next question, or the review screen (null) after the last. */
export function nextPlace(index: number, total: number): number | null {
  return index + 1 < total ? index + 1 : null;
}

export interface Answered {
  correct: boolean;
  /** -1 for an activity round. */
  correctIndex: number;
  explanation: string | null;
  points: number;
  /** Activity rounds: how many of the parts (items, pairs) were right. */
  right: number;
  parts: number;
  /** PUZZLE: the items in the right order; MATCH: the right pairs, [left, right]; otherwise null. */
  solution: string[] | [string, string][] | null;
  state: PlayState;
  /** Wave 1b: every right choice (multi-select), the judged share 0 to 1, false for a poll, and the answer key. */
  correctIndexes?: number[];
  fraction?: number;
  counted?: boolean;
  key?: AnswerKey;
  /** Wave 3: the worked solution, shown only now, after the answer; null when the question has none. */
  steps?: string | null;
  /** Practice: which try this was, and whether the question comes back at the end (the answer is kept back till then). */
  tryNumber?: number;
  comesBack?: boolean;
  /** Arcade (V64): the water this answer earned and whether a build break opens now; null without a game. */
  arcade?: ArcadeTurn | null;
  /** Cube Lines and Tower: the bead or block this answer brought; null without one of those games. */
  puzzle?: PuzzleTurn | null;
}

/** One check of a skill game. answered: the question's verdict when this check finished it; null while the round goes on, and when all is handed in at the end. */
export interface SkillGameChecked extends SkillChecked {
  answered: Answered | null;
}

/** "Second try", "Third try", or null for a first try. */
export function tryText(tryNumber: number | undefined, say: Say = english): string | null {
  if (!tryNumber || tryNumber <= 1) return null;
  return tryNumber === 2 ? say("Second try") : tryNumber === 3 ? say("Third try") : say("Try {n}", { n: tryNumber });
}

/** What a student sends for one activity round. */
export type ActivityAnswer = { order: number[] } | { matches: number[] } | { knew: boolean };

/**
 * What a student sends for a Wave 1b question. The value is sent both on its own ({choices}, {text}, {value}, as
 * {order} already is) and inside {answer: {...}}, the live game's form, so either reading of the request works.
 */
export type TypedAnswer =
  | { choices: number[]; answer: { choices: number[] } }
  | { text: string; answer: { text: string } }
  | { value: number; answer: { value: number } }
  | { answer: { categories: Record<number, number> } }
  | { answer: { point: { x: number; y: number } } }
  | { answer: { ideas: string[] } }
  | { answer: { blanks: string[] } }
  | { answer: Record<string, never> };

export const typedAnswer = {
  choices: (choices: number[]): TypedAnswer => ({ choices, answer: { choices } }),
  text: (text: string): TypedAnswer => ({ text, answer: { text } }),
  value: (value: number): TypedAnswer => ({ value, answer: { value } }),
  /** A categorise question: each item's shown place to the category it was put in (only nested: it has no flat form). */
  categories: (categories: Record<number, number>): TypedAnswer => ({ answer: { categories } }),
  /** Fill in the blanks: one text per gap, in order; an empty text leaves that gap blank (only nested). */
  blanks: (blanks: string[]): TypedAnswer => ({ answer: { blanks } }),
  /** Wave 2h: a pin on the image, each coordinate a share of its width and height (only nested). */
  point: (point: { x: number; y: number }): TypedAnswer => ({ answer: { point } }),
  /** A slide: nothing to answer, Continue moves the attempt on. */
  seen: (): TypedAnswer => ({ answer: {} }),
};

export const ACTIVITY_TYPES = ["PUZZLE", "MATCH", "CARD"];

/**
 * The notice on a student's home page for an assignment due within 24 hours: "Due today" when the due time falls on
 * the viewer's own today, else "Due tomorrow". Null when it is not {@code dueSoon} (or has no due time).
 */
export function dueSoonText(a: { dueAt: string | null; dueSoon?: boolean; status?: string }, now: Date = new Date(), say: Say = english): string | null {
  if (!a.dueSoon || !a.dueAt || a.status === "DONE") return null;
  const due = new Date(a.dueAt);
  return due.toDateString() === now.toDateString() ? say("Due today") : say("Due tomorrow");
}

/** "Tue 4 Nov, 15:00" in the viewer's own time zone. */
export function whenText(iso: string, say: Say = english): string {
  return new Date(iso).toLocaleString(say.tag ?? pageTag(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

/** "Due Tue 4 Nov, 15:00" in the viewer's own time zone, or null. */
export function dueText(dueAt: string | null, say: Say = english): string | null {
  if (!dueAt) return null;
  return say("Due {when}", { when: whenText(dueAt, say) });
}

/** "Opens Tue 4 Nov, 15:00" while it has not opened yet, else null. */
export function opensText(opensAt: string | undefined | null, now: Date = new Date()): string | null {
  if (!opensAt || new Date(opensAt) <= now) return null;
  return "Opens " + whenText(opensAt);
}

/**
 * The teacher's line for an assignment's schedule: "Opens Tue 4 Nov, 09:00 · Due Fri 7 Nov, 15:00 · late work
 * accepted", "No due date", "Closed" (by the teacher) or "Past due, taking late work".
 */
export function scheduleText(a: { dueAt: string | null; closedAt: string | null; opensAt?: string; allowLate?: boolean;
                               late?: boolean }, now: Date = new Date()): string {
  if (a.closedAt) return "Closed";
  const parts = [opensText(a.opensAt, now), a.late ? "Past due, taking late work" : dueText(a.dueAt) ?? "No due date"];
  if (a.dueAt && a.allowLate && !a.late) parts.push("late work accepted");
  return parts.filter(Boolean).join(" · ");
}

/** An instant as a datetime-local input's value, in the viewer's own time zone ("2026-12-09T15:30"); "" for none. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
}

/** A datetime-local input's value (the viewer's own time) as an instant for the API; null when empty. */
export function fromLocalInput(value: string): string | null {
  return value ? new Date(value).toISOString() : null;
}
