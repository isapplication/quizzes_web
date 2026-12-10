import { blank, type EditorQuestion, missing, toServer } from "./questionTypes";

/**
 * Gap 15: "Ask the class", one click. A quick question (one multiple-choice question, or a poll when no answer is marked
 * right) and an exit ticket (three short prompts at the end of a lesson) are made as a normal quiz of the teacher's own,
 * published, and hosted at once, so they show in My quizzes and the report like any game. These helpers only build the
 * quiz; the page makes the calls.
 */

/** The three prompts of an exit ticket: how well it landed, one thing learned, one thing still unclear. */
export const EXIT_TICKET_PROMPTS = [
  "How well did you understand today's lesson?",
  "What is one thing you learned today?",
  "What is still unclear to you?",
] as const;

export interface QuickQuestion {
  text: string;
  /** Typed answers; empty boxes are ignored. */
  answers: string[];
  /** Indexes into {@code answers} marked right; none makes it a poll (no right answer, no points). */
  right: number[];
}

/** A quick question's title in My quizzes, like "Quick question: Is 7 a prime number?". */
export function quickTitle(text: string): string {
  const t = text.trim().replace(/\s+/g, " ");
  const head = t.length > 60 ? t.slice(0, 57).trimEnd() + "..." : t;
  return "Quick question: " + head;
}

/** The question the teacher typed, as an editor question; empty answer boxes dropped and the right marks followed. */
export function quickEditorQuestion(q: QuickQuestion): EditorQuestion {
  const kept: { text: string; was: number }[] = [];
  q.answers.forEach((a, was) => { if (a.trim()) kept.push({ text: a.trim(), was }); });
  const poll = q.right.length === 0;
  const base = blank(poll ? "POLL" : q.right.length > 1 ? "MULTI_SELECT" : "QUIZ");
  return {
    ...base,
    text: q.text.trim(),
    // A quick question is answered at once: 30 seconds, one point (a poll has none to give).
    timeLimitSeconds: 30,
    choices: kept.map((k) => k.text),
    correctIndexes: poll ? [] : kept.flatMap((k, i) => (q.right.includes(k.was) ? [i] : [])),
  };
}

/** The exit ticket as editor questions: a 1 to 5 scale, then two open answers. */
export function exitTicketQuestions(): EditorQuestion[] {
  const scale = blank("SCALE");
  return [
    { ...scale, text: EXIT_TICKET_PROMPTS[0], payload: { ...scale.payload, min: 1, max: 5, lowLabel: "Not at all", highLabel: "Fully" } },
    { ...blank("OPEN_ENDED"), text: EXIT_TICKET_PROMPTS[1] },
    { ...blank("OPEN_ENDED"), text: EXIT_TICKET_PROMPTS[2] },
  ];
}

/** What stops a quick question being asked, in words for the teacher; null when it is ready. */
export function quickProblem(q: QuickQuestion): string | null {
  if (!q.text.trim()) return "Write the question.";
  const kept = q.answers.filter((a) => a.trim()).length;
  if (kept < 2) return "Give at least two answers.";
  // The same checks the editor makes, so the server never has to refuse it.
  return missing(quickEditorQuestion(q));
}

/** The body that saves the quiz as its draft: {@code PUT /api/v1/content/quizzes/{id}/draft}. */
export function draftBody(title: string, subject: string, grade: number, questions: EditorQuestion[]) {
  return { title, subject, grade, questions: questions.map(toServer) };
}
