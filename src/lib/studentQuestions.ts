import { english, type Say } from "./say";

/**
 * Students write the questions: a student sends their teacher one multiple-choice question, and the teacher approves
 * it into one of their quizzes or rejects it with a short reason.
 *
 * The limits here are the Quiz API's own (QuestionRules), repeated so the student is told what is wrong before they
 * send. The server checks them again: this is for the student, not for safety.
 */

export type StudentQuestionStatus = "PENDING" | "APPROVED" | "REJECTED";

/** One submission as the API returns it. Every field is a student's own words: show it as text, never as markup. */
export interface StudentQuestion {
  id: string;
  /** Who wrote it; the teacher's list shows this. */
  studentName: string;
  text: string;
  choices: string[];
  correctIndex: number;
  explanation: string | null;
  status: StudentQuestionStatus;
  /** The teacher's one line when they rejected it, or null. */
  decisionNote: string | null;
  createdAt: string;
  decidedAt: string | null;
}

/** What the API takes when a student sends a question. */
export interface StudentQuestionSubmission {
  text: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}

/** The form as the student fills it in: one answer per row, blank rows left out when it is sent. */
export interface WrittenQuestion {
  text: string;
  answers: string[];
  /** The row the student marked right, or null while they have not chosen. */
  correctRow: number | null;
  explanation: string;
}

export const MAX_TEXT = 120;
export const MAX_ANSWER = 75;
export const MAX_EXPLANATION = 160;
export const MIN_ANSWERS = 2;
export const MAX_ANSWERS = 6;
/** Rows on the form: four, like the answers in a live game. The last two may be left blank. */
export const ANSWER_ROWS = 4;

export function emptyQuestion(): WrittenQuestion {
  return { text: "", answers: Array(ANSWER_ROWS).fill(""), correctRow: null, explanation: "" };
}

/**
 * The form as the API takes it: blank rows dropped, and the right answer followed to its new place, so marking the
 * fourth row right still works when the third was left blank.
 */
export function toSubmission(written: WrittenQuestion): StudentQuestionSubmission {
  const kept = written.answers
    .map((answer, row) => ({ text: answer.trim(), row }))
    .filter((answer) => answer.text !== "");
  return {
    text: written.text.trim(),
    choices: kept.map((answer) => answer.text),
    correctIndex: kept.findIndex((answer) => answer.row === written.correctRow),
    explanation: written.explanation.trim(),
  };
}

/** What is still wrong with the question, in words the student can act on; empty means it is ready to send. */
export function problems(written: WrittenQuestion, say: Say = english): string[] {
  const found: string[] = [];
  const sent = toSubmission(written);
  if (sent.text === "") {
    found.push(say("Write your question in the first box."));
  } else if (sent.text.length > MAX_TEXT) {
    found.push(say("Your question is {n} characters. Shorten it to {max} or fewer.", { n: sent.text.length, max: MAX_TEXT }));
  }
  if (sent.choices.length < MIN_ANSWERS) {
    found.push(say("Write at least {n} answers to choose between.", { n: MIN_ANSWERS }));
  } else if (sent.choices.length > MAX_ANSWERS) {
    found.push(say("A question can have up to {n} answers.", { n: MAX_ANSWERS }));
  }
  if (sent.choices.some((choice) => choice.length > MAX_ANSWER)) {
    found.push(say("Each answer can be up to {n} characters. Shorten the long one.", { n: MAX_ANSWER }));
  }
  if (new Set(sent.choices).size !== sent.choices.length) {
    found.push(say("Two answers are the same. Make every answer different."));
  }
  if (sent.correctIndex < 0 && sent.choices.length >= MIN_ANSWERS) {
    found.push(say("Mark which answer is the right one."));
  }
  if (sent.explanation.length > MAX_EXPLANATION) {
    found.push(say("Your explanation is {n} characters. Shorten it to {max} or fewer.", { n: sent.explanation.length, max: MAX_EXPLANATION }));
  }
  return found;
}

/** What a student sees next to one of their own questions. */
export function statusText(question: Pick<StudentQuestion, "status" | "decisionNote">, say: Say = english): string {
  if (question.status === "PENDING") return say("Waiting for your teacher");
  if (question.status === "APPROVED") return say("Your teacher used it");
  return question.decisionNote ? say("Not used: {note}", { note: question.decisionNote }) : say("Your teacher did not use it");
}

/** The chip class that matches the status, so it does not read by colour alone. */
export function statusChip(status: StudentQuestionStatus): string {
  if (status === "APPROVED") return "chip chip-ok";
  if (status === "REJECTED") return "chip chip-danger";
  return "chip chip-warn";
}
