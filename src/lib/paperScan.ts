import { LETTERS, type Letter } from "./paper";

/**
 * Gap 50 (Part run P24), the camera reader's half: a small mark of our own design, printed once on every paper
 * card (paper.ts), that a camera can read even when the student has turned the whole card to put a different
 * letter on top. Pure and rotation-only, so it is tested without a camera: {@link encodeMark} draws the mark as the
 * camera would see it for a given card and letter; {@link decodeMark} reads a 5×5 grid of dark/light cells, sampled
 * from wherever the teacher lines the card up in the on-screen guide, back into a card number and letter.
 *
 * The mark is a 5×5 grid. Three corners (top-left, top-right, bottom-left) are always dark and the fourth
 * (bottom-right) always light, which breaks the grid's rotational symmetry: whichever of the four 90° turns makes
 * the corners read that way is the turn needed to undo the card's own (the mark turns with the whole card when a
 * student turns it, so recovering that turn also says which letter is now on top). The seven cells after the
 * corners, in a fixed order, hold the card's number (6 bits, 1 to 60) and one parity bit, so a smudged or
 * misread mark is rejected rather than read as the wrong card.
 */
export const GRID = 5;

/** Cells read in this order hold the card number's 6 bits, then one even-parity bit. */
const DATA_CELLS: [number, number][] = [[0, 1], [0, 2], [0, 3], [1, 0], [1, 1], [1, 2], [1, 3]];

type Grid = boolean[][];

function emptyGrid(): Grid {
  return Array.from({ length: GRID }, () => Array<boolean>(GRID).fill(false));
}

/** Rotates a square grid 90 degrees clockwise, {@code times} times (0 to 3). */
function rotateCw(grid: Grid, times: number): Grid {
  let g = grid;
  for (let t = 0; t < ((times % 4) + 4) % 4; t++) {
    const next = emptyGrid();
    for (let r = 0; r < GRID; r++) for (let c = 0; c < GRID; c++) next[c][GRID - 1 - r] = g[r][c];
    g = next;
  }
  return g;
}

function cornersMatch(g: Grid): boolean {
  return g[0][0] && g[0][GRID - 1] && g[GRID - 1][0] && !g[GRID - 1][GRID - 1];
}

/** The mark as the camera sees it when card {@code card} (1 to {@link MAX_CARDS} in paper.ts) is held with
 *  {@code letter} at the top. Throws for a card number that will not fit in 6 bits (over 63). */
export function encodeMark(card: number, letter: Letter): Grid {
  if (card < 1 || card > 63) {
    throw new Error("A card number must be 1 to 63 to fit this mark.");
  }
  const canonical = emptyGrid();
  canonical[0][0] = true;
  canonical[0][GRID - 1] = true;
  canonical[GRID - 1][0] = true;
  canonical[GRID - 1][GRID - 1] = false;
  const bits = [0, 1, 2, 3, 4, 5].map((i) => ((card - 1) >> i) & 1);
  const parity = bits.reduce((a, b) => a ^ b, 0);
  [...bits, parity].forEach((bit, i) => {
    const [r, c] = DATA_CELLS[i];
    canonical[r][c] = bit === 1;
  });
  return rotateCw(canonical, LETTERS.indexOf(letter));
}

/** What {@link decodeMark} read, or why it would not trust the mark. */
export type MarkResult = { card: number; letter: Letter } | null;

/**
 * Reads a 5×5 grid of dark ({@code true}) and light cells sampled from the camera's view, in whatever rotation
 * the card happens to be turned to. Returns null when no single turn gives a pattern this mark would ever print
 * (a blank or unreadable view) or when the parity bit does not match (a misread cell), so a bad read never
 * updates the tally with the wrong card or letter.
 */
export function decodeMark(sampled: Grid): MarkResult {
  if (sampled.length !== GRID || sampled.some((row) => row.length !== GRID)) {
    return null;
  }
  for (let r = 0; r < 4; r++) {
    const g = rotateCw(sampled, r);
    if (!cornersMatch(g)) continue;
    const bits: number[] = DATA_CELLS.map(([row, col]) => (g[row][col] ? 1 : 0));
    const parity = bits.slice(0, 6).reduce((a, b) => a ^ b, 0);
    if (parity !== bits[6]) continue;
    const card = bits.slice(0, 6).reduce((n, bit, i) => n | (bit << i), 0) + 1;
    const letter = LETTERS[(4 - r) % 4];
    return { card, letter };
  }
  return null;
}

/**
 * Turns a square patch of camera pixels (RGBA, {@code width} by {@code width}, as a canvas's
 * {@code ImageData.data} for the on-screen guide the teacher lines a card up in) into the 5×5 grid
 * {@link decodeMark} reads: each cell's average brightness, against the midpoint of the darkest and lightest
 * cell, so it still works whether the room is bright or dim. Pure, so it is tested without a camera or canvas.
 */
export function sampleGrid(data: Uint8ClampedArray, width: number): Grid {
  const cell = width / GRID;
  const brightness: number[][] = [];
  for (let r = 0; r < GRID; r++) {
    brightness.push([]);
    for (let c = 0; c < GRID; c++) {
      let sum = 0;
      let count = 0;
      const y0 = Math.floor(r * cell);
      const y1 = Math.floor((r + 1) * cell);
      const x0 = Math.floor(c * cell);
      const x1 = Math.floor((c + 1) * cell);
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 4;
          sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
          count++;
        }
      }
      brightness[r].push(count > 0 ? sum / count : 255);
    }
  }
  const flat = brightness.flat();
  const threshold = (Math.min(...flat) + Math.max(...flat)) / 2;
  return brightness.map((row) => row.map((b) => b < threshold));
}
