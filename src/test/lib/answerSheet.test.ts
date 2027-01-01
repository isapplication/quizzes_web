import { describe, expect, it } from "vitest";
import { BUBBLE_RADIUS, bubbleCentre, CODE_BLOCK, codeFrom, codeSquares, MARK, MARK_CENTRES, MAX_ROWS, PRACTICE_CODE, PRACTICE_ROWS, rowStart, ROWS_PER_COLUMN, SHEET_HEIGHT, SHEET_WIDTH } from "@/lib/answerSheet";

const CODE = "1a3f09b7c2d4e5f601";

describe("the printed code", () => {
  it("gives back the number it was made from", () => {
    expect(codeSquares(CODE)).toHaveLength(CODE_BLOCK.columns * CODE_BLOCK.rows);
    expect(codeFrom(codeSquares(CODE))).toBe(CODE);
    expect(codeFrom(codeSquares(PRACTICE_CODE))).toBe(PRACTICE_CODE);
  });

  it("is refused when any one or two squares are read wrongly", () => {
    const squares = codeSquares(CODE);
    for (let first = 0; first < squares.length; first++) {
      for (let second = first; second < squares.length; second++) {
        const wrong = squares.map((dark, i) => (i === first || i === second ? !dark : dark));
        expect(codeFrom(wrong), first + "," + second).toBeNull();
      }
    }
  });

  it("is refused when it is all paper, all ink, or another page layout", () => {
    expect(codeFrom(Array(88).fill(false))).toBeNull();
    expect(codeFrom(Array(88).fill(true))).toBeNull();
    expect(codeFrom(codeSquares("2" + CODE.slice(1)))).toBeNull();
  });
});

describe("the places on the sheet", () => {
  it("keeps every row on the page, clear of the marks, the code and each other", () => {
    for (let row = 0; row < MAX_ROWS; row++) {
      const last = bubbleCentre(row, 5);
      expect(last.x + BUBBLE_RADIUS).toBeLessThan(row < ROWS_PER_COLUMN ? rowStart(ROWS_PER_COLUMN).x : SHEET_WIDTH);
      expect(last.y - BUBBLE_RADIUS).toBeGreaterThan(CODE_BLOCK.y + CODE_BLOCK.rows * CODE_BLOCK.square);
      for (const mark of MARK_CENTRES) {
        for (let choice = 0; choice < 6; choice++) {
          const at = bubbleCentre(row, choice);
          expect(Math.hypot(at.x - mark.x, at.y - mark.y)).toBeGreaterThan(MARK.ringRadius + BUBBLE_RADIUS + 1);
        }
      }
    }
    expect(rowStart(MAX_ROWS - 1).y).toBeLessThan(SHEET_HEIGHT);
    expect(bubbleCentre(1, 0).y - bubbleCentre(0, 0).y).toBeGreaterThan(2 * BUBBLE_RADIUS + 1);
  });

  it("has a practice sheet with both kinds of question", () => {
    expect(PRACTICE_ROWS.some((row) => row.many)).toBe(true);
    expect(PRACTICE_ROWS.some((row) => !row.many)).toBe(true);
  });
});
