import { fromServer, type EditorQuestion, type QType } from "./questionTypes";
import { sameSolid } from "./solids";

/** Where the picker looks: the IS Quiz library, the teacher's own quizzes, or quizzes colleagues shared. */
export type PickerSource = "library" | "mine" | "shared";

export const PICKER_SOURCES: { id: PickerSource; label: string }[] = [
  { id: "library", label: "IS Quiz library" },
  { id: "mine", label: "My quizzes" },
  { id: "shared", label: "Shared by colleagues" },
];

/** One question the picker found, as the API sends it; {@code question} is in the editor's own shape. */
export interface PickerItem {
  kind: "LIBRARY" | "SCHOOL";
  questionId: string;
  quizTitle: string;
  course: string | null;
  question: Record<string, unknown>;
}

export interface PickerPage {
  questions: PickerItem[];
  more: boolean;
}

export interface PickerSearch {
  source: PickerSource;
  grade: number;
  /** A library course id; empty for every course of the grade. */
  course: string;
  standard: string;
  /** A question type; empty for every type. */
  type: QType | "";
  text: string;
  /** The quiz being edited, left out of "My quizzes". */
  exclude: string;
  page: number;
}

/** A quiz holds this many questions (the editor's own limit). */
export const MAX_QUESTIONS = 100;

/** The types the library holds, offered as the type filter for it. */
export const LIBRARY_TYPES: QType[] = ["QUIZ", "TRUE_FALSE", "TYPE_ANSWER", "PUZZLE", "SLIDER"];

/** The address of one page of results. Grade and course only narrow the library: a teacher's own quizzes are few. */
export function pickerUrl(s: PickerSearch): string {
  const u = new URLSearchParams({ source: s.source });
  if (s.source === "library") {
    u.set("grade", String(s.grade));
    u.set("scope", "all");
    if (s.course) u.set("course", s.course);
  } else if (s.exclude && s.source === "mine") {
    u.set("exclude", s.exclude);
  }
  if (s.standard) u.set("standard", s.standard);
  if (s.type) u.set("types", s.type);
  if (s.text.trim()) u.set("q", s.text.trim());
  if (s.page > 0) u.set("page", String(s.page));
  return "/api/v1/question-picker/questions?" + u.toString();
}

/** A found question in the editor's shape, with the note of where it came from. */
export function picked(item: PickerItem): EditorQuestion {
  return fromServer(item.question);
}

const same = (a: string, b: string) => a.trim().replace(/\s+/g, " ").toLowerCase() === b.trim().replace(/\s+/g, " ").toLowerCase();

/** Whether the quiz already holds this question: picked before, or a question with the same words (and the same 3D object). */
export function alreadyIn(questions: EditorQuestion[], item: PickerItem): boolean {
  const text = String(item.question.text ?? "");
  const solid = (item.question.payload as { solid?: unknown } | null | undefined)?.solid;
  return questions.some((q) => q.pickedFrom?.id === item.questionId || (text.trim() !== "" && same(q.text, text) && sameSolid(q.payload.solid, solid)));
}

/** How many more questions the quiz can take. */
export function room(questions: EditorQuestion[]): number {
  return Math.max(0, MAX_QUESTIONS - questions.length);
}

/** The quiz with the ticked questions added at the end, in the order they were found; never past the limit. */
export function withPicked(questions: EditorQuestion[], items: PickerItem[]): EditorQuestion[] {
  return [...questions, ...items.slice(0, room(questions)).map(picked)];
}

/** The right answer in a few words, for "Show answer and explanation"; null where a question has no one right answer. */
export function answerLine(q: EditorQuestion): string | null {
  switch (q.type) {
    case "QUIZ":
    case "MULTI_SELECT":
    case "TRUE_FALSE": {
      const right = q.correctIndexes.map((i) => q.choices[i]).filter((c) => c !== undefined && c !== "");
      return right.length ? right.join(", ") : null;
    }
    case "TYPE_ANSWER": {
      const accept = (q.payload.accept ?? []).filter((a) => a.trim() !== "");
      return accept.length ? accept.join(", ") : null;
    }
    case "SLIDER": {
      const answer = q.payload.answer;
      if (answer === null || answer === undefined) return null;
      return q.payload.unit ? `${answer} ${q.payload.unit}` : String(answer);
    }
    case "PUZZLE":
      return q.choices.length ? q.choices.join(" → ") : null;
    default:
      return null;
  }
}
