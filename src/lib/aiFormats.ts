/**
 * What a teacher can ask AI Studio to make (quiz-docs/docs/ai-formats-design.md). The Quiz API decides which formats there
 * are, how many questions each usually has and which types it may have (GET /api/v1/ai/status); this file holds the words
 * and the example a teacher reads before choosing.
 */
import { DEFAULT_TYPES, WRITABLE } from "./aiStudio";
import { type EditorQuestion, fromServer, type QType } from "./questionTypes";

export type FormatId = "QUIZ" | "LESSON" | "VOCABULARY" | "EXIT_TICKET" | "READINESS" | "TRUE_FALSE" | "DRILL";
export type LevelId = "EASIER" | "ON_GRADE" | "HARDER";

/** A format as the API offers it. */
export interface OfferedFormat {
  format: FormatId;
  usualCount: number;
  allowedTypes: QType[];
  usualTypes: QType[];
}

export interface FormatWords {
  group: "Teach" | "Check" | "Practise";
  name: string;
  line: string;
  /** How this works, in three short steps. */
  how: string[];
}

export const LEVELS: { id: LevelId; label: string }[] = [
  { id: "EASIER", label: "Easier" },
  { id: "ON_GRADE", label: "Grade level" },
  { id: "HARDER", label: "Harder" },
];

export const FORMAT_WORDS: Record<FormatId, FormatWords> = {
  QUIZ: {
    group: "Teach", name: "Quiz", line: "Questions on any topic, in the types you choose.",
    how: ["Pick the question types.", "Review the draft and publish it.", "Play it live or set it as homework."],
  },
  LESSON: {
    group: "Teach", name: "Lesson", line: "Short slides that teach, with questions between them.",
    how: ["Each slide teaches one idea.", "The questions after it check that idea.", "Use it live, or let students go at their own pace."],
  },
  VOCABULARY: {
    group: "Teach", name: "Vocabulary", line: "The topic's key words: meaning, use and sorting.",
    how: ["It picks the key words of your topic.", "Students meet each word in a different way.", "Good before a new unit, or to revise one."],
  },
  EXIT_TICKET: {
    group: "Check", name: "Exit ticket", line: "Three quick checks before class ends, then \"How sure do you feel?\"",
    how: ["Start it in the last five minutes.", "Three questions check today's topic.", "The last one asks how sure students feel. It earns no points."],
  },
  READINESS: {
    group: "Check", name: "Readiness check", line: "What students need to know before you start the topic.",
    how: ["Name the topic you are about to teach.", "It asks about the ideas that come before it.", "The report shows what to go over first."],
  },
  TRUE_FALSE: {
    group: "Check", name: "True or false", line: "Statements built on common mistakes, each with the reason.",
    how: ["Quick to play, so it makes a good warm-up.", "Each false statement is a mistake students really make.", "The reason shows after they answer."],
  },
  DRILL: {
    group: "Practise", name: "Practice drill", line: "One skill, many short questions, from easy to hard.",
    how: ["Name one skill.", "Questions start easy and get harder.", "Best as homework, or at students' own pace."],
  },
};

export const FORMAT_GROUPS = ["Teach", "Check", "Practise"] as const;

/** What an API from before formats offers. */
const QUIZ_AND_LESSON: OfferedFormat[] = [
  { format: "QUIZ", usualCount: 10, allowedTypes: WRITABLE, usualTypes: DEFAULT_TYPES },
  { format: "LESSON", usualCount: 10, allowedTypes: WRITABLE, usualTypes: DEFAULT_TYPES },
];

/** The formats to show, in this page's order: what the API offers, less any this page doesn't know yet. */
export function formatsToShow(offered: OfferedFormat[] | undefined): OfferedFormat[] {
  const known = (Object.keys(FORMAT_WORDS) as FormatId[]).flatMap((id) => offered?.find((f) => f.format === id) ?? []);
  return known.length > 0 ? known : QUIZ_AND_LESSON;
}

/** The question counts to choose from, with the format's usual one and the one chosen now. */
export function countsFor(usualCount: number, chosen: number): number[] {
  return [...new Set([3, 5, 10, 15, usualCount, chosen])].sort((a, b) => a - b);
}

/** One short example of each format, shown before a draft starts: stored questions about adding fractions, not AI output. */
export function exampleOf(format: FormatId): EditorQuestion {
  return fromServer({ timeLimitSeconds: 20, choices: [], correctIndexes: [], payload: {}, ...EXAMPLES[format] });
}

const EXAMPLES: Record<FormatId, Record<string, unknown>> = {
  QUIZ: { type: "QUIZ", text: "What is 1/2 + 1/4?", choices: ["3/4", "2/6", "1/6", "2/4"], correctIndexes: [0],
    explanation: "1/2 is the same as 2/4, and 2/4 + 1/4 = 3/4." },
  LESSON: { type: "SLIDE", text: "You can only add fractions when the pieces are the same size. Change them so the bottom numbers match.",
    payload: { title: "Same-sized pieces first" } },
  VOCABULARY: { type: "FILL_BLANKS", text: "The top number of a fraction is the ___.", payload: { blanks: [["numerator"]] },
    explanation: "The numerator tells how many parts you have." },
  EXIT_TICKET: { type: "QUIZ", text: "Which is a common denominator for 1/4 and 1/6?", choices: ["12", "10", "6", "8"],
    correctIndexes: [0], explanation: "Both 4 and 6 divide into 12." },
  READINESS: { type: "QUIZ", text: "Which fraction is equal to 1/2?", choices: ["2/4", "2/3", "1/4", "3/4"], correctIndexes: [0],
    explanation: "2 out of 4 equal parts is one half." },
  TRUE_FALSE: { type: "TRUE_FALSE", text: "1/2 + 1/4 = 2/6", choices: ["True", "False"], correctIndexes: [1],
    explanation: "The tops and bottoms were added. 2/4 + 1/4 = 3/4." },
  DRILL: { type: "TYPE_ANSWER", text: "1/5 + 2/5 = ?", payload: { accept: ["3/5"] }, explanation: "Same bottom number: add the tops." },
};
