/** Questions from a spreadsheet: the file check done in the browser, and the two calls (check, then import). */
import { api, downloadFile } from "./api";

export const SHEET = { accept: ".xlsx,.csv", maxBytes: 2 * 1024 * 1024, maxQuestions: 100 };

/** One row of the file as the server understood it; `problems` is empty when the row can be imported. */
export interface SheetRow {
  row: number;
  type: "QUIZ" | "MULTI_SELECT" | "TRUE_FALSE" | "TYPE_ANSWER";
  text: string;
  answers: string[];
  /** Positions in `answers` of the right ones; empty for a type-answer question, whose answers are all accepted. */
  correct: number[];
  timeLimitSeconds: number;
  problems: string[];
  notes: string[];
}

export interface SheetResult {
  /** The draft that was made; null for a check. */
  quizId: string | null;
  title: string;
  good: number;
  bad: number;
  notice: string | null;
  rows: SheetRow[];
}

export const SHEET_TYPE_LABEL: Record<SheetRow["type"], string> = {
  QUIZ: "Quiz", MULTI_SELECT: "Multi-select", TRUE_FALSE: "True/false", TYPE_ANSWER: "Type answer",
};

/** A plain-words problem with the chosen file before anything is uploaded; null when it can go up. */
export function sheetProblem(file: { name: string; size: number }): string | null {
  const name = file.name.toLowerCase();
  if (!name.endsWith(".xlsx") && !name.endsWith(".csv")) {
    if (name.endsWith(".xls")) return "That is an older .xls file. Open it in Excel and save it as .xlsx, then choose that file.";
    if (name.endsWith(".numbers")) return "That is a Numbers file. In Numbers, choose File, Export To, Excel, then choose that file.";
    if (name.endsWith(".pdf") || name.endsWith(".docx") || name.endsWith(".doc")) {
      return "IS Quiz reads questions from a spreadsheet. Download the template, paste your questions into it, and choose that file.";
    }
    return "Choose an .xlsx or .csv file. From Google Sheets, use File, Download, Microsoft Excel (.xlsx).";
  }
  if (file.size === 0) return "That file is empty. Choose a spreadsheet that has your questions in it.";
  if (file.size > SHEET.maxBytes) {
    return `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. Spreadsheets up to 2 MB can be imported. Keep only the`
      + " question rows and remove any pictures.";
  }
  return null;
}

function form(file: File, more: Record<string, string>): FormData {
  const body = new FormData();
  body.append("file", file);
  Object.entries(more).forEach(([k, v]) => body.append(k, v));
  return body;
}

/** Reads the file and says what each row holds; nothing is saved. */
export function checkSheet(file: File): Promise<SheetResult> {
  return api<SheetResult>("/api/v1/content/quizzes/import-sheet", { method: "POST", body: form(file, {}) });
}

/** Makes a draft quiz of the file's good rows. */
export function importSheet(file: File, title: string, subject: string, grade: number, courseId: string | null): Promise<SheetResult> {
  return api<SheetResult>("/api/v1/content/quizzes/import-sheet", {
    method: "POST",
    body: form(file, { confirm: "true", title, subject, grade: String(grade), ...(courseId && { courseId }) }),
  });
}

export function downloadSheetTemplate(): Promise<void> {
  return downloadFile("/api/v1/content/quizzes/import-sheet/template", "IS Quiz questions template.xlsx");
}
