/** Paper answer sheets of an assignment, as the API gives them (PaperSheets.java), and the rules of the page that prints and checks them. */
import type { SheetRow } from "./answerSheet";
import type { ShownPicture } from "./media";
import type { RowReading } from "./sheetScan";

export interface PaperQuestion {
  /** As on the results page: slides have no number. */
  number: number;
  text: string;
  visual: string | null;
  /** More than one answer may be right. */
  many: boolean;
  choices: string[];
  image: ShownPicture | null;
  choiceImages: (ShownPicture | null)[];
  passage: { title?: string; text: string } | null;
}

/** {@code rows}: the numbers of the questions on this student's sheet. {@code done}: NO, or how the student's work came in. */
export interface StudentSheet { code: string; name: string; rows: number[]; done: "NO" | "ONLINE" | "PAPER" }

export interface PaperSheetsView {
  title: string;
  batch: string;
  questions: PaperQuestion[];
  leftOut: { number: number; text: string; reason: "TYPE" | "SCREEN" | "NO_ROOM" }[];
  sheets: StudentSheet[];
}

export interface SavedSheet { name: string; correct: number; questions: number; replaced: boolean }

export function questionsOn(sheet: StudentSheet, view: PaperSheetsView): PaperQuestion[] {
  return view.questions.filter((question) => sheet.rows.includes(question.number));
}

export function printedRows(questions: PaperQuestion[]): SheetRow[] {
  return questions.map((q) => ({ number: q.number, choices: q.choices.length, many: q.many }));
}

/** A sheet's number starts with its page layout and its assignment, then the student, then the questions it was printed with. */
const ASSIGNMENT_END = 7;
const STUDENT_END = 15;

/** What to say about a scanned sheet this page has no student for, in the words the API would use. */
export function strangeSheet(code: string, sheets: StudentSheet[]): string {
  if (!sheets.some((sheet) => sheet.code.slice(0, ASSIGNMENT_END) === code.slice(0, ASSIGNMENT_END))) {
    return "This sheet belongs to another assignment. Open that assignment and scan it there.";
  }
  if (sheets.some((sheet) => sheet.code.slice(0, STUDENT_END) === code.slice(0, STUDENT_END))) {
    return "This sheet was printed before the questions changed, so its rows no longer match. Choose the student by name and type in the answers, or print a new sheet.";
  }
  return "The student on this sheet is not in this assignment's batch now. Check the batch, or print a new sheet.";
}

/** One row while the teacher checks it: {@code settled} once nothing about it is in doubt, or the teacher has decided. */
export interface CheckedRow { marked: number[]; settled: boolean }

export function toCheck(readings: RowReading[]): CheckedRow[] {
  return readings.map((row) => ({ marked: row.marked, settled: row.doubt === null }));
}

/** The teacher's press on a choice: it joins or leaves the answers, or takes the place of the one answer there can be. */
export function pressChoice(row: CheckedRow, choice: number, many: boolean): CheckedRow {
  const had = row.marked.includes(choice);
  if (many) {
    const marked = had ? row.marked.filter((c) => c !== choice) : [...row.marked, choice].sort((a, b) => a - b);
    return { marked, settled: true };
  }
  return { marked: had && row.marked.length === 1 ? [] : [choice], settled: true };
}
