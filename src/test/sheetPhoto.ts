import { BUBBLE_RADIUS, bubbleCentre, CODE_BLOCK, codeSquares, MARK, MARK_CENTRES, type Point, SHEET_HEIGHT, SHEET_WIDTH, type SheetRow } from "@/lib/answerSheet";
import { type CameraPicture, perspective } from "@/lib/sheetScan";

/** Draws photos of a filled-in answer sheet, so that the reader is tested with pictures no student ever appears in. */

/** {@code darkness}: how much of the light the pencil takes, 0 to 1; {@code size}: of the circle, 1 for all of it. */
export interface PencilMark { row: number; choice: number; darkness?: number; size?: number }

export interface SheetPhoto {
  code: string;
  rows: SheetRow[];
  marks?: PencilMark[];
  width?: number;
  height?: number;
  /** Where the sheet's four corners are in the picture, clockwise from the sheet's own top left; the whole picture less a margin when left out. */
  corners?: Point[];
  /** The light at a place in the picture (0 to 1 across and down), 1 for white paper at its brightest. */
  light?: (x: number, y: number) => number;
  /** The most a pixel is off, of 255. */
  noise?: number;
  /** Paper that is not flat: how far, in millimetres, the print at a place of the sheet has moved. */
  bend?: (at: Point) => Point;
  /** Something lying on the sheet, in millimetres. */
  cover?: { x: number; y: number; width: number; height: number; brightness: number };
  /** Widens every line by blurring over this many pixels. */
  blur?: number;
}

export function photoOf(photo: SheetPhoto): CameraPicture {
  const { width = 900, height = 1200, noise = 4, blur = 0 } = photo;
  const corners = photo.corners ?? [{ x: 40, y: 40 }, { x: width - 40, y: 40 }, { x: width - 40, y: 40 + (width - 80) * SHEET_HEIGHT / SHEET_WIDTH }, { x: 40, y: 40 + (width - 80) * SHEET_HEIGHT / SHEET_WIDTH }];
  const toSheet = perspective(corners, [{ x: 0, y: 0 }, { x: SHEET_WIDTH, y: 0 }, { x: SHEET_WIDTH, y: SHEET_HEIGHT }, { x: 0, y: SHEET_HEIGHT }]);
  const printed = printOf(photo);
  const grain = pseudoRandom(7);
  let brightness = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let seen = 0;
      for (const [dx, dy] of [[0.25, 0.25], [0.75, 0.75]]) {
        const at = toSheet({ x: x + dx, y: y + dy });
        const moved = photo.bend?.(at) ?? { x: 0, y: 0 };
        seen += printed(at.x - moved.x, at.y - moved.y) / 2;
      }
      brightness[y * width + x] = seen * 235 * (photo.light?.(x / width, y / height) ?? 1);
    }
  }
  if (blur > 0) brightness = blurred(brightness, width, height, blur);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < brightness.length; i++) {
    const value = brightness[i] + (grain() * 2 - 1) * noise;
    data[4 * i] = data[4 * i + 1] = data[4 * i + 2] = value;
    data[4 * i + 3] = 255;
  }
  return { data, width, height };
}

const DESK = 0.55;
const INK = 0.12;

/** How light the sheet is at a place on it: paper, print, pencil, or the desk beside it. */
function printOf({ code, rows, marks = [], cover }: SheetPhoto): (x: number, y: number) => number {
  const squares = codeSquares(code);
  const bubbles = rows.flatMap((row, rowIndex) => Array.from({ length: row.choices }, (_, choice) => ({
    ...bubbleCentre(rowIndex, choice), mark: marks.find((m) => m.row === rowIndex && m.choice === choice),
  })));
  // The circles by the 10 mm square they touch: looking at all of them for every pixel would take minutes.
  const near = new Map<string, typeof bubbles>();
  for (const bubble of bubbles) {
    for (const x of new Set([Math.floor((bubble.x - 4) / 10), Math.floor((bubble.x + 4) / 10)])) {
      for (const y of new Set([Math.floor((bubble.y - 4) / 10), Math.floor((bubble.y + 4) / 10)])) {
        near.set(x + "," + y, [...(near.get(x + "," + y) ?? []), bubble]);
      }
    }
  }
  return (x, y) => {
    if (x < -6 || y < -6 || x > SHEET_WIDTH + 6 || y > SHEET_HEIGHT + 6) return DESK;
    if (cover && x >= cover.x && y >= cover.y && x < cover.x + cover.width && y < cover.y + cover.height) return cover.brightness;
    for (const mark of MARK_CENTRES) {
      const away = Math.hypot(x - mark.x, y - mark.y);
      if (away <= MARK.dotRadius || (away >= MARK.holeRadius && away <= MARK.ringRadius)) return INK;
    }
    const column = Math.floor((x - CODE_BLOCK.x) / CODE_BLOCK.square);
    const line = Math.floor((y - CODE_BLOCK.y) / CODE_BLOCK.square);
    if (column >= 0 && column < CODE_BLOCK.columns && line >= 0 && line < CODE_BLOCK.rows) return squares[line * CODE_BLOCK.columns + column] ? INK : 1;
    // Lines of text at the top left: a name, a batch, a title.
    if (y > 20 && y < 46 && x > 14 && x < 110 && Math.floor(y / 3) % 2 === 0 && Math.sin(x * 4) > 0.2) return 0.2;
    for (const bubble of near.get(Math.floor(x / 10) + "," + Math.floor(y / 10)) ?? []) {
      const away = Math.hypot(x - bubble.x, y - bubble.y);
      if (bubble.mark && away < BUBBLE_RADIUS * (bubble.mark.size ?? 1)) return 1 - (bubble.mark.darkness ?? 0.65);
      if (Math.abs(away - BUBBLE_RADIUS) < 0.2) return 0.35;
      // The printed letter, light grey.
      if (Math.abs(x - bubble.x) < 0.2 && Math.abs(y - bubble.y) < 1) return 0.6;
    }
    return 1;
  };
}

function blurred(brightness: Float32Array, width: number, height: number, reach: number): Float32Array<ArrayBuffer> {
  const across = new Float32Array(brightness.length);
  const both = new Float32Array(brightness.length);
  for (const [from, to, step] of [[brightness, across, 1], [across, both, width]] as const) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const at = y * width + x;
        const place = step === 1 ? x : y;
        const last = step === 1 ? width - 1 : height - 1;
        let sum = 0;
        for (let d = -reach; d <= reach; d++) sum += from[at + (Math.min(last, Math.max(0, place + d)) - place) * step];
        to[at] = sum / (2 * reach + 1);
      }
    }
  }
  return both;
}

/** The same "random" numbers every run, so a test that passes once passes always. */
export function pseudoRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** The sheet's corners turned by {@code degrees} round the middle of a picture of this size. */
export function turned(degrees: number, width: number, height: number, sheetWidth: number): Point[] {
  const angle = (degrees * Math.PI) / 180;
  const halfWidth = sheetWidth / 2;
  const halfHeight = (sheetWidth * SHEET_HEIGHT) / SHEET_WIDTH / 2;
  return [[-halfWidth, -halfHeight], [halfWidth, -halfHeight], [halfWidth, halfHeight], [-halfWidth, halfHeight]].map(([x, y]) => ({
    x: width / 2 + x * Math.cos(angle) - y * Math.sin(angle),
    y: height / 2 + x * Math.sin(angle) + y * Math.cos(angle),
  }));
}
