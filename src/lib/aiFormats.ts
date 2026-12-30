/**
 * What a teacher can ask AI Studio to make (quiz-docs/docs/ai-formats-design.md). The Quiz API decides which formats there
 * are, how many questions each usually has and which types it may have (GET /api/v1/ai/status); this file holds the words
 * and the example a teacher reads before choosing.
 */
import { DEFAULT_TYPES, type SourceKind, WRITABLE } from "./aiStudio";
import { type EditorQuestion, fromServer, type QType } from "./questionTypes";

export type FormatId = "QUIZ" | "LESSON" | "VOCABULARY" | "EXIT_TICKET" | "READINESS" | "TRUE_FALSE" | "DRILL"
  | "SPOT_ERROR" | "SCENARIO" | "CHECK_WORK" | "FROM_FILE";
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
  FROM_FILE: {
    group: "Teach", name: "Questions from my file", line: "Your own worksheet or PDF, turned into a playable quiz.",
    how: ["Choose a worksheet, photo or text with questions in it.", "It copies the questions; it doesn't write new ones.",
      "Check the answers marked \"Worked out by AI\"."],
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
  SPOT_ERROR: {
    group: "Practise", name: "Spot the error", line: "Finished work with one mistake. Students find it.",
    how: ["Students read the work step by step.", "They choose the step that went wrong.", "The reason shows how to put it right."],
  },
  SCENARIO: {
    group: "Practise", name: "Scenario", line: "A real-life situation, then questions that use it.",
    how: ["Students read a short situation.", "Two or three questions use it.", "The text stays on screen while they answer."],
  },
  CHECK_WORK: {
    group: "Practise", name: "Check the work", line: "A made-up student's answer. The class judges it and gives advice.",
    how: ["Students read an answer from \"a student\". No name is used.", "They decide if it is right.", "Then they choose the best advice."],
  },
};

/** Copying questions needs material that has them: a file, photos or text, never a topic, an article or a web page. */
export function takesSource(format: FormatId, source: SourceKind): boolean {
  return format !== "FROM_FILE" || (source !== "TOPIC" && source !== "WIKIPEDIA" && source !== "WEB");
}

/** The formats whose questions are explained by their explanation alone, in any subject (the API's hasSolutions). */
const WITHOUT_SOLUTIONS: FormatId[] = ["SPOT_ERROR", "SCENARIO", "CHECK_WORK", "FROM_FILE"];

/** Whether a question that needs working out gets a worked solution too. */
export function getsSolutions(format: FormatId, subject: string): boolean {
  return (subject === "Math" || subject === "Science") && !WITHOUT_SOLUTIONS.includes(format);
}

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
  SPOT_ERROR: { type: "QUIZ", text: "Which step has the mistake?", choices: ["Step 1", "Step 2", "Step 3"], correctIndexes: [1],
    explanation: "1/4 is 3/12, not 4/12. The answer is 11/12.",
    payload: { passage: { title: "Work on 2/3 + 1/4",
      text: "Step 1: A common denominator is 12.\nStep 2: 2/3 = 8/12 and 1/4 = 4/12.\nStep 3: 8/12 + 4/12 = 12/12 = 1." } } },
  SCENARIO: { type: "QUIZ", text: "How much do the flour and dates weigh together?", choices: ["1¼ kg", "4/6 kg", "1 kg", "1¾ kg"],
    correctIndexes: [0], explanation: "3/4 + 2/4 = 5/4 = 1¼.",
    payload: { passage: { title: "Baking for the class",
      text: "Mariam is making date biscuits in Riyadh. She uses 3/4 kg of flour and 1/2 kg of dates. Her tin holds 1½ kg." } } },
  FROM_FILE: { type: "QUIZ", text: "What is 2/5 + 1/10?", choices: ["1/2", "3/15", "3/10", "3/5"], correctIndexes: [0],
    explanation: "4/10 + 1/10 = 5/10 = 1/2." },
  CHECK_WORK: { type: "TRUE_FALSE", text: "The student's answer is right.", choices: ["True", "False"], correctIndexes: [1],
    explanation: "3/4 − 2/4 = 1/4.",
    payload: { passage: { title: "A student's answer to 3/4 − 1/2",
      text: "\"3 − 1 = 2 and 4 − 2 = 2, so the answer is 2/2, which is 1.\"" } } },
};
