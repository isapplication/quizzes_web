/**
 * The paper answer sheet: one page per student with four corner marks, a printed code and a row of circles per question.
 * Every place on it is in millimetres from the sheet's top left corner, and both the page that prints it
 * (AnswerSheetPage.tsx) and the camera reader (sheetScan.ts) take the places from here, so they can never differ.
 * The size fits inside the margins of both A4 and US Letter; a printer that shrinks the page does no harm, because the
 * reader measures everything from the corner marks.
 */
export const SHEET_WIDTH = 180;
export const SHEET_HEIGHT = 250;

/** A corner mark is a dot inside a thick ring: nothing a student writes looks like it, and it looks the same at any turn. */
export const MARK = { dotRadius: 2.2, holeRadius: 4, ringRadius: 6 };
/** Their centres, clockwise from the top left. */
export const MARK_CENTRES: Point[] = [{ x: 8, y: 8 }, { x: 172, y: 8 }, { x: 172, y: 242 }, { x: 8, y: 242 }];

/** The printed code: a block of dark and light squares, row by row from its top left corner. */
export const CODE_BLOCK = { x: 131, y: 20, square: 3.2, columns: 11, rows: 8 };

export const BUBBLE_RADIUS = 2.7;
export const ROWS_PER_COLUMN = 25;
/** The server leaves out what does not fit (PaperSheets.MAX_ROWS). */
export const MAX_ROWS = 2 * ROWS_PER_COLUMN;
const FIRST_ROW_Y = 57;
const ROW_STEP = 7.1;
const COLUMN_X = [12, 96];
/** From the start of a row, where its number is, to its first circle. */
const NUMBER_WIDTH = 15;
const BUBBLE_STEP = 9.6;

export interface Point { x: number; y: number }

/** One row of circles; {@code many}: the question may have more than one answer. */
export interface SheetRow { number: number; choices: number; many: boolean }

/** Where row {@code index} (from 0) starts: the middle of its height, at the left of its number. */
export function rowStart(index: number): Point {
  return { x: COLUMN_X[Math.floor(index / ROWS_PER_COLUMN)], y: FIRST_ROW_Y + (index % ROWS_PER_COLUMN) * ROW_STEP };
}

export function bubbleCentre(rowIndex: number, choice: number): Point {
  const start = rowStart(rowIndex);
  return { x: start.x + NUMBER_WIDTH + choice * BUBBLE_STEP, y: start.y };
}

/** A sheet's number: 18 hex digits made by the server (PaperSheets.code), the first one being this page layout. */
const LAYOUT = "1";
const CODE_DIGITS = 18;
/** The sheet to try scanning with: it belongs to no assignment and no student, and nothing on it is ever saved. */
export const PRACTICE_CODE = LAYOUT + "0".repeat(CODE_DIGITS - 1);
export const PRACTICE_ROWS: SheetRow[] = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, choices: 4, many: i >= 8 }));

/** CRC-16 (CCITT): any one to sixteen squares in a run read wrongly change it, so a smudged code is never taken for another. */
function checksum(digits: string): number {
  let crc = 0xffff;
  for (const digit of digits) {
    const value = parseInt(digit, 16);
    for (let bit = 3; bit >= 0; bit--) {
      const carried = ((crc >> 15) & 1) !== ((value >> bit) & 1);
      crc = (crc << 1) & 0xffff;
      if (carried) crc ^= 0x1021;
    }
  }
  return crc;
}

/** The squares of the printed code, {@code true} for a dark one: the sheet's number, then its checksum. */
export function codeSquares(code: string): boolean[] {
  const digits = code + checksum(code).toString(16).padStart(4, "0");
  return [...digits].flatMap((digit) => [8, 4, 2, 1].map((bit) => (parseInt(digit, 16) & bit) !== 0));
}

/** The sheet's number from its squares; null when the checksum does not agree, or the page is not one of ours. */
export function codeFrom(squares: boolean[]): string | null {
  let digits = "";
  for (let i = 0; i < squares.length; i += 4) {
    digits += squares.slice(i, i + 4).reduce((value, dark) => value * 2 + (dark ? 1 : 0), 0).toString(16);
  }
  const code = digits.slice(0, CODE_DIGITS);
  const agrees = parseInt(digits.slice(CODE_DIGITS), 16) === checksum(code);
  return agrees && code.startsWith(LAYOUT) ? code : null;
}
