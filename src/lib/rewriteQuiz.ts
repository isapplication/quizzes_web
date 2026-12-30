import type { QuestionView } from "./content";

/**
 * Gaps 55 and 56, a quiz in another language or at another reading level. The questions go to AI Studio as the pasted
 * material, with an instruction in the focus line, so the draft goes through the same two checks as every AI draft (the
 * format check, and a blind answer check that must reach the same right answer). The teacher reviews and edits it before it
 * is saved as a new quiz; nothing here changes the original.
 */
export const LANGUAGES = ["Spanish", "French", "Arabic", "Urdu", "Portuguese", "Mandarin Chinese", "German", "Tagalog", "Vietnamese"] as const;

export const LEVELS: { id: string; label: string; instruction: string }[] = [
  { id: "SIMPLER", label: "Simpler (shorter sentences, easier words)", instruction: "Rewrite these questions with shorter sentences and easier words, about two grades lower in reading level." },
  { id: "LEARNERS", label: "For English learners", instruction: "Rewrite these questions in plain English for English learners: common words, short sentences, no idioms." },
  { id: "HARDER", label: "More challenging", instruction: "Rewrite these questions with richer vocabulary and more demanding wording, about two grades higher in reading level." },
];

export type Rewrite = { kind: "LANGUAGE"; language: string } | { kind: "LEVEL"; level: string };

/** The most questions AI Studio drafts in one run. */
export const MAX_QUESTIONS = 10;

/** The focus line (at most 300 characters) that tells the AI what to do with the material; null for a choice we don't offer. */
export function focusLine(r: Rewrite): string | null {
  if (r.kind === "LANGUAGE") {
    if (!(LANGUAGES as readonly string[]).includes(r.language)) return null;
    return `Write these same questions in ${r.language}. Keep what each one asks and keep every right answer the same.`;
  }
  return LEVELS.find((l) => l.id === r.level)?.instruction ?? null;
}

const LETTERS = "ABCDEFGH";

/** The questions as plain material, right answers marked, for the pasted-text source (100 to 20,000 characters). */
export function materialOf(questions: (Pick<QuestionView, "text" | "choices" | "correctIndexes" | "correctIndex" | "type"> & { answer?: QuestionView["answer"] })[]): string {
  return questions.slice(0, MAX_QUESTIONS).map((q, i) => {
    const right = q.correctIndexes && q.correctIndexes.length ? q.correctIndexes : q.correctIndex >= 0 ? [q.correctIndex] : [];
    const options = q.choices.map((c, j) => `${LETTERS[j] ?? j + 1}) ${c}`).join("\n");
    const key = right.length ? `Right answer: ${right.map((j) => LETTERS[j] ?? j + 1).join(", ")}` : "";
    return [`Question ${i + 1}: ${q.text}`, options, key].filter(Boolean).join("\n");
  }).join("\n\n");
}

export interface Handoff {
  topic: string;
  text: string;
  grade: number;
  subject: string;
  /** The quiz's course, so that the new quiz is filed under it too. */
  course: string | null;
  count: number;
}

/** What the studio is prefilled with, or the reason it cannot be: too few words to be material, or an unknown choice. */
export function handoff(r: Rewrite, quiz: { grade: number; subject: string; course?: string | null }, questions: Parameters<typeof materialOf>[0]): Handoff | string {
  const topic = focusLine(r);
  if (!topic) return "Choose one of the languages or levels in the list.";
  // Without its 3D object a question can't be answered, and the AI gets words only: those questions stay behind.
  const inWords = questions.filter((q) => !q.answer?.solid);
  const text = materialOf(inWords);
  if (text.length < 100) return "This quiz has too little text to rewrite. Add a few more questions first.";
  return { topic, text: text.slice(0, 20000), grade: quiz.grade, subject: quiz.subject, course: quiz.course ?? null, count: Math.min(inWords.length, MAX_QUESTIONS) };
}

export const HANDOFF_KEY = "qp:rewrite";
