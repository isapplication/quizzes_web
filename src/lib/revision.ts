import type { ReportQuestion } from "@/components/QuestionResult";
import { pageTag } from "@/lib/pageTag";
import { isoDay } from "@/lib/reports";
import { english, type Say } from "@/lib/say";

/**
 * Ready for revision (quiz-docs/docs/weak-topic-revision-plan.md): the topics a teacher's students need more practice in.
 * The server decides who needs what (Revision.java); these are its answers and the words around them.
 */
export interface RevisionTopic {
  classCode: string;
  /** The batch or class name teachers know. */
  className: string;
  /** The quiz the questions came from. */
  topic: string;
  title: string;
  students: number;
  /** Set when one student needs it, as in one-to-one teaching. */
  studentName: string | null;
  percentRight: number | null;
  lastSource: "GAME" | "ASSIGNMENT" | null;
  lastAnsweredAt: string | null;
  sent: SentRevision | null;
}

export interface SentRevision {
  assignmentId: string;
  /** Null when the teacher took the day away later. */
  dueAt: string | null;
  students: number;
  done: number;
  /** The same questions, by the students who are done; null while nobody is. */
  percentBefore: number | null;
  percentAfter: number | null;
  /** This person may open its results. */
  mayOpen: boolean;
}

export interface RevisionTopics {
  days: number;
  /** The list opens with this many topics. */
  firstShown: number;
  topics: RevisionTopic[];
}

/** What the teacher looks at before sending. */
export interface RevisionLook {
  students: { id: string; name: string; right: number; answered: number }[];
  /** Most missed first. */
  questions: (ReportQuestion & { questionId: string })[];
}

/** What a press of Send gave. {@code already}: these students had it before, so nothing new went out. */
export interface SentNow {
  assignmentId: string;
  students: number;
  dueAt: string | null;
  already: boolean;
}

/** One line of the list. A topic can have several: a revision sent to some students, and others who need it now. */
export const lineKey = (t: Pick<RevisionTopic, "classCode" | "topic" | "sent">) => [t.classCode, t.topic, t.sent?.assignmentId ?? "ready"].join("/");

/** The list with {@code topic}'s line replaced by what was just sent, until the server's own list is read again. */
export function withSent(topics: RevisionTopic[], topic: RevisionTopic, now: SentNow): RevisionTopic[] {
  const sent: RevisionTopic = { ...topic, students: now.students, sent: {
    assignmentId: now.assignmentId, dueAt: now.dueAt, students: now.students, done: 0, percentBefore: null, percentAfter: null, mayOpen: true } };
  return topics.filter((t) => lineKey(t) !== lineKey(sent)).map((t) => (lineKey(t) === lineKey(topic) ? sent : t));
}

export const revisionAddress = (t: Pick<RevisionTopic, "classCode" | "topic">) =>
  "/api/v1/reports/classes/" + encodeURIComponent(t.classCode) + "/revision/" + t.topic;

/** "Amelia Stone" for one student, else "6 students". */
export function whoText(t: { students: number; studentName?: string | null }, say: Say = english): string {
  if (t.students !== 1) return say("{n} students", { n: t.students });
  return t.studentName ?? say("1 student");
}

/** "Live game, Tue 29 Dec": where its questions were last answered; null when the students need it no more. */
export function lastAnsweredText(t: Pick<RevisionTopic, "lastSource" | "lastAnsweredAt">, say: Say = english): string | null {
  if (!t.lastSource || !t.lastAnsweredAt) return null;
  const day = dayText(new Date(t.lastAnsweredAt), say);
  return t.lastSource === "GAME" ? say("Live game, {day}", { day }) : say("Homework, {day}", { day });
}

/** "Sat 2 Jan", in the reader's own time zone. */
export function dayText(date: Date, say: Say = english): string {
  return date.toLocaleDateString(say.tag ?? pageTag(), { weekday: "short", day: "numeric", month: "short" });
}

/** The days offered with one press: tomorrow, and the next Monday unless that is tomorrow. */
export function dueDays(today: Date = new Date()): { tomorrow: string; monday: string | null } {
  const inDays = (days: number) => isoDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days));
  const toMonday = (8 - today.getDay()) % 7 || 7;
  return { tomorrow: inDays(1), monday: toMonday === 1 ? null : inDays(toMonday) };
}

/** A revision is due at the end of the chosen day, where the teacher is. {@code day}: "2027-01-02". */
export const endOfDay = (day: string) => new Date(day + "T23:59:00");

/** What stops the teacher from sending, or null. {@code day} is empty while none is chosen. */
export function sendProblem(ticked: number, day: string, now: Date = new Date()) {
  if (ticked === 0) return "Tick at least one question to send.";
  if (!day) return "Choose the day it is due.";
  return endOfDay(day) <= now ? "That day has passed. Choose today or later." : null;
}
