/**
 * Gap 29: a common assessment: one quiz given to several classes, then compared. Groups a teacher's assignments by quiz,
 * and lines up each class's average and each question's percent right side by side.
 */
import { groupName } from "./classGroups";

export interface Assigned {
  assignmentId: string;
  title: string;
  classCode: string | null;
  className?: string | null;
  quizKey?: string;
  finished: number;
  /** Part run P14: "game" for a live game (its id in assignmentId); an assignment otherwise. */
  kind?: "game";
}

export interface QuizGroup {
  quizKey: string;
  title: string;
  /** One assignment per class (the newest wins when a class has two). */
  assignments: Assigned[];
}

/** Quizzes given to two or more different classes, most classes first. */
export function commonGroups(list: Assigned[]): QuizGroup[] {
  const byQuiz = new Map<string, Assigned[]>();
  for (const a of list) {
    if (!a.quizKey || !a.classCode) continue;
    byQuiz.set(a.quizKey, [...(byQuiz.get(a.quizKey) ?? []), a]);
  }
  const groups: QuizGroup[] = [];
  for (const [quizKey, items] of byQuiz) {
    const perClass = new Map<string, Assigned>();
    for (const a of items) perClass.set(a.classCode as string, a);   // later ones in the list replace earlier ones
    if (perClass.size >= 2) {
      groups.push({ quizKey, title: items[0].title, assignments: [...perClass.values()].sort((x, y) => groupName(x).localeCompare(groupName(y), undefined, { numeric: true })) });
    }
  }
  return groups.sort((x, y) => y.assignments.length - x.assignments.length || x.title.localeCompare(y.title));
}

export interface ClassResult {
  classCode: string;
  className: string;
  attempts: { correct: number; scored?: number; questions: number; finishedAt: string | null }[];
  questions: { number: number; text: string; answered: number; percentCorrect: number }[];
}

export interface Comparison {
  classes: { classCode: string; className: string; finished: number; average: number | null }[];
  /** Per question: its text and each class's percent right (null when nobody in that class answered it). */
  questions: { number: number; text: string; percents: (number | null)[] }[];
}

export function compareClasses(results: ClassResult[]): Comparison {
  const classes = results.map((r) => {
    const done = r.attempts.filter((a) => a.finishedAt && (a.scored ?? a.questions) > 0);
    const average = done.length === 0 ? null
      : Math.round(done.reduce((s, a) => s + (a.correct / (a.scored ?? a.questions)) * 100, 0) / done.length);
    return { classCode: r.classCode, className: r.className, finished: done.length, average };
  });
  const numbers = [...new Set(results.flatMap((r) => r.questions.map((q) => q.number)))].sort((a, b) => a - b);
  const questions = numbers.map((n) => ({
    number: n,
    text: results.flatMap((r) => r.questions).find((q) => q.number === n)?.text ?? "",
    percents: results.map((r) => {
      const q = r.questions.find((x) => x.number === n);
      return q && q.answered > 0 ? Math.round(q.percentCorrect) : null;
    }),
  }));
  return { classes, questions };
}
