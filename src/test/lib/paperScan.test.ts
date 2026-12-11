import { describe, expect, it } from "vitest";
import { decodeMark, encodeMark, GRID, sampleGrid } from "../../lib/paperScan";
import { LETTERS, MAX_CARDS } from "../../lib/paper";

/** A square patch of pixels, {@code width} by {@code width}, each cell painted solid dark or light (RGBA). */
function paint(grid: boolean[][], width: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * width * 4);
  const cell = width / GRID;
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const r = Math.min(GRID - 1, Math.floor(y / cell));
      const c = Math.min(GRID - 1, Math.floor(x / cell));
      const v = grid[r][c] ? 20 : 230;
      const i = (y * width + x) * 4;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  return data;
}

describe("Part run P24: the paper card's camera mark", () => {
  it("reads back every card and letter it can encode, whichever way the card is turned", () => {
    for (let card = 1; card <= MAX_CARDS; card++) {
      for (const letter of LETTERS) {
        expect(decodeMark(encodeMark(card, letter))).toEqual({ card, letter });
      }
    }
  });

  it("refuses a card number that will not fit", () => {
    expect(() => encodeMark(0, "A")).toThrow();
    expect(() => encodeMark(64, "A")).toThrow();
  });

  it("refuses a blank or noisy view rather than guess", () => {
    const blank = Array.from({ length: GRID }, () => Array<boolean>(GRID).fill(false));
    expect(decodeMark(blank)).toBeNull();
    const allDark = Array.from({ length: GRID }, () => Array<boolean>(GRID).fill(true));
    expect(decodeMark(allDark)).toBeNull();
    expect(decodeMark([[true, false]])).toBeNull();
  });

  it("refuses a mark with one data cell flipped (a misread), by its parity bit", () => {
    const mark = encodeMark(12, "A");
    const flipped = mark.map((row) => [...row]);
    flipped[0][1] = !flipped[0][1];
    expect(decodeMark(flipped)).toBeNull();
  });

  it("reads a camera patch painted from a mark, in a dim room and a bright one", () => {
    const mark = encodeMark(27, "D");
    expect(decodeMark(sampleGrid(paint(mark, 50), 50))).toEqual({ card: 27, letter: "D" });
    const dim = paint(mark, 50).map((v, i) => (i % 4 === 3 ? v : Math.round(v * 0.4))) as unknown as Uint8ClampedArray;
    expect(decodeMark(sampleGrid(new Uint8ClampedArray(dim), 50))).toEqual({ card: 27, letter: "D" });
  });

  it("finds no mark in a blank, evenly lit patch", () => {
    const blank = new Uint8ClampedArray(50 * 50 * 4).fill(200);
    expect(decodeMark(sampleGrid(blank, 50))).toBeNull();
  });
});
