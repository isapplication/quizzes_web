/** Idea cards on the "Get ideas" page (quiz-docs/docs/question-picker-design.md): one card is one lesson moment. */

export interface IdeaSlot {
  count: number;
  /** A question type, or MIXED. */
  type: string;
  /** LIBRARY: ready questions first; LINE: always a starting line the teacher completes. */
  fill: "LIBRARY" | "LINE";
  line: string;
}

export interface IdeaCard {
  code: string;
  name: string;
  when: string;
  minutes: number;
  gradeMin: number;
  gradeMax: number;
  game: string;
  art: string;
  steps: string[];
  tip: string | null;
  slots: IdeaSlot[];
}

/** A topic of a course the library has questions for. */
export interface IdeaTopic {
  standard: string;
  title: string;
  questions: number;
}

export interface IdeaPreview {
  code: string;
  topic: string;
  ready: number;
  toWrite: number;
}

export interface IdeaMade {
  quizId: string;
  title: string;
  ready: number;
  toWrite: number;
}

/** What "Use this idea" sends: the words of the topic always; a course and a standard only when chosen. */
export interface IdeaRequest {
  grade: number;
  subject: string;
  courseId: string | null;
  standard: string | null;
  topic: string;
  /** With a course and no standard: questions from the whole course, not only those about the words. */
  anyTopic: boolean;
}

/** The topic list's own choice for "Any topic of this course"; no choice means the typed words choose the questions. */
export const ANY_TOPIC = "*";

export const TOPIC_MIN = 2;
export const TOPIC_MAX = 50;

/** Whether a card is written for a grade (Kindergarten is 0). */
export function fitsGrade(card: Pick<IdeaCard, "gradeMin" | "gradeMax">, grade: number): boolean {
  return grade >= card.gradeMin && grade <= card.gradeMax;
}

/** How many questions a card's draft holds. */
export function questionCount(card: Pick<IdeaCard, "slots">): number {
  return card.slots.reduce((n, s) => n + s.count, 0);
}

/** The topic's words as they are sent: trimmed, single spaces. */
export function topicWords(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

export function topicOk(text: string): boolean {
  const words = topicWords(text);
  return words.length >= TOPIC_MIN && words.length <= TOPIC_MAX;
}

/** A library quiz title as the topic's words: as it is written (it may hold a name), never longer than the limit. */
export function topicFromTitle(title: string): string {
  const words = topicWords(title);
  return words.length > TOPIC_MAX ? words.slice(0, TOPIC_MAX).trim() : words;
}

export function ideaRequest(grade: number, courseId: string, standard: string, topic: string, subject = "Other"): IdeaRequest {
  const anyTopic = !!courseId && standard === ANY_TOPIC;
  return {
    grade, subject, courseId: courseId || null, standard: courseId && standard && !anyTopic ? standard : null, topic: topicWords(topic), anyTopic,
  };
}
