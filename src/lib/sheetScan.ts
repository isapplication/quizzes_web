import { BUBBLE_RADIUS, bubbleCentre, CODE_BLOCK, codeFrom, MARK, MARK_CENTRES, type Point, type SheetRow } from "./answerSheet";

/**
 * Reads a photo of a paper answer sheet, all on the teacher's own device: the picture is never sent or stored. It finds
 * the four corner marks, works out how the page lies in the picture from them, reads the printed code, and measures how
 * dark each circle is against the paper round it. It never guesses: a row it is not sure of says why, and the teacher
 * looks at the paper.
 */

/** A picture as a canvas gives it: four bytes a pixel, red, green, blue and opacity. */
export interface CameraPicture { data: Uint8ClampedArray; width: number; height: number }

/**
 * Why no sheet was read. NO_SHEET: no corner mark in view; PART_OF_SHEET: some, not all four; BLURRED: all four, but the code
 * can't be read; TWO_SHEETS: two whole sheets in one picture.
 */
export type ScanProblem = "NO_SHEET" | "PART_OF_SHEET" | "BLURRED" | "TWO_SHEETS";

/** What to look at on the paper. FAINT: a light, small or rubbed out mark; TWO_MARKS: two answers where one is asked; HIDDEN: covered or too dark. */
export type RowDoubt = "FAINT" | "TWO_MARKS" | "HIDDEN";

/** One row as read: {@code marked} the places of its filled circles (none for an empty row), {@code doubt} when the teacher must decide. */
export interface RowReading { marked: number[]; doubt: RowDoubt | null }

/** {@code rows} is null for a sheet that is not one of those the page knows. */
export type SheetReading = { problem: ScanProblem } | { problem: null; code: string; rows: RowReading[] | null };

/** {@code rowsOf}: the rows printed on the sheet with this code, or null when it is not one of ours. */
export function readSheet(picture: CameraPicture, rowsOf: (code: string) => SheetRow[] | null): SheetReading {
  const brightness = brightnessOf(picture);
  const dark = darkPixels(brightness, picture.width, picture.height);
  const marks = findCornerMarks(dark, picture.width, picture.height);
  if (marks.length < 4) return { problem: marks.length === 0 ? "NO_SHEET" : "PART_OF_SHEET" };

  const pages = pagesIn(marks, brightness, dark, picture.width, picture.height);
  if (pages.length === 0) return { problem: "BLURRED" };
  if (new Set(pages.map((page) => page.code)).size > 1) return { problem: "TWO_SHEETS" };
  const { code, toPicture } = pages[0];
  const rows = rowsOf(code);
  const photo: Photo = { brightness, width: picture.width, height: picture.height, toPicture };
  return { problem: null, code, rows: rows && rows.map((row, i) => readRow(photo, row, i)) };
}

/**
 * Two looks at the same sheet from a moving camera: a row both read alike stands, and a row they read differently is
 * left to the teacher.
 */
export function agreeing(first: RowReading[], second: RowReading[]): RowReading[] {
  return second.map((row, i) => {
    const same = first[i].doubt === null && first[i].marked.join() === row.marked.join();
    return row.doubt === null && !same ? { ...row, doubt: "FAINT" } : row;
  });
}

// ---------------------------------------------------------------- the picture, dark and light

function brightnessOf({ data, width, height }: CameraPicture): Uint8Array {
  const brightness = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < brightness.length; i++, p += 4) {
    brightness[i] = (77 * data[p] + 150 * data[p + 1] + 29 * data[p + 2]) >> 8;
  }
  return brightness;
}

/** A pixel is dark when it is this much darker than the pixels round it, so a shadow across the page changes nothing. */
const DARK_SHARE = 0.82;
/** And by at least this many of 255 steps, so the grain of a dim picture is not taken for ink. */
const DARK_STEPS = 14;

function darkPixels(brightness: Uint8Array, width: number, height: number): Uint8Array {
  // Sums of every rectangle from the top left corner: the mean round a pixel then takes four look-ups.
  const line = width + 1;
  const sums = new Uint32Array(line * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += brightness[y * width + x];
      sums[(y + 1) * line + x + 1] = sums[y * line + x + 1] + rowSum;
    }
  }
  const reach = Math.max(8, Math.round(Math.min(width, height) / 22));
  const dark = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - reach) * line;
    const bottom = Math.min(height, y + reach + 1) * line;
    const rows = (bottom - top) / line;
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - reach);
      const right = Math.min(width, x + reach + 1);
      const mean = (sums[bottom + right] - sums[bottom + left] - sums[top + right] + sums[top + left]) / (rows * (right - left));
      const value = brightness[y * width + x];
      if (value < mean * DARK_SHARE && mean - value > DARK_STEPS) dark[y * width + x] = 1;
    }
  }
  return dark;
}

// ---------------------------------------------------------------- the corner marks

/** Dark pixels that touch each other. */
interface Shape { left: number; right: number; top: number; bottom: number; pixels: number; sumX: number; sumY: number }

interface CornerMark extends Point { size: number }

const MOST_MARKS = 8;

/** The dot-in-a-ring marks, the largest first. */
function findCornerMarks(dark: Uint8Array, width: number, height: number): CornerMark[] {
  const { shapes, shapeAt } = findShapes(dark, width, height);
  const marks: CornerMark[] = [];
  const largestDot = Math.min(width, height) / 10;
  shapes.forEach((dot, dotIndex) => {
    const across = dot.right - dot.left + 1;
    const down = dot.bottom - dot.top + 1;
    const isDot = across >= 4 && down >= 4 && across <= largestDot && down <= largestDot
      && Math.max(across, down) < 2.5 * Math.min(across, down) && dot.pixels > 0.58 * across * down;
    if (!isDot) return;
    const ringIndex = ringRound(dot, dotIndex, shapeAt, width, height);
    if (ringIndex >= 0 && isRingOf(shapes[ringIndex], dot)) {
      marks.push({ x: dot.sumX / dot.pixels, y: dot.sumY / dot.pixels, size: shapes[ringIndex].right - shapes[ringIndex].left });
    }
  });
  marks.sort((a, b) => b.size - a.size);
  // A dot a student drew inside a circle is far smaller than the real marks.
  return marks.filter((mark) => mark.size > 0.45 * marks[0].size).slice(0, MOST_MARKS);
}

/** Labels every dark pixel with its shape (from 1; 0 is paper). */
function findShapes(dark: Uint8Array, width: number, height: number): { shapes: Shape[]; shapeAt: Int32Array } {
  const shapeAt = new Int32Array(width * height);
  const shapes: Shape[] = [];
  const toVisit = new Int32Array(width * height);
  for (let first = 0; first < dark.length; first++) {
    if (!dark[first] || shapeAt[first]) continue;
    const label = shapes.length + 1;
    const shape: Shape = { left: width, right: 0, top: height, bottom: 0, pixels: 0, sumX: 0, sumY: 0 };
    let waiting = 0;
    toVisit[waiting++] = first;
    shapeAt[first] = label;
    while (waiting > 0) {
      const at = toVisit[--waiting];
      const x = at % width;
      const y = (at - x) / width;
      shape.pixels++;
      shape.sumX += x;
      shape.sumY += y;
      if (x < shape.left) shape.left = x;
      if (x > shape.right) shape.right = x;
      if (y < shape.top) shape.top = y;
      if (y > shape.bottom) shape.bottom = y;
      for (let nextY = Math.max(0, y - 1); nextY <= Math.min(height - 1, y + 1); nextY++) {
        for (let nextX = Math.max(0, x - 1); nextX <= Math.min(width - 1, x + 1); nextX++) {
          const next = nextY * width + nextX;
          if (dark[next] && !shapeAt[next]) {
            shapeAt[next] = label;
            toVisit[waiting++] = next;
          }
        }
      }
    }
    shapes.push(shape);
  }
  return { shapes, shapeAt };
}

/** The one shape met going left, right, up and down from a dot, or -1 when they are not all the same. */
function ringRound(dot: Shape, dotIndex: number, shapeAt: Int32Array, width: number, height: number): number {
  const centreX = Math.round(dot.sumX / dot.pixels);
  const centreY = Math.round(dot.sumY / dot.pixels);
  const reach = 2 * Math.max(dot.right - dot.left + 1, dot.bottom - dot.top + 1);
  let ring = 0;
  for (const [stepX, stepY] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let met = 0;
    for (let step = 1; step <= reach && !met; step++) {
      const x = centreX + step * stepX;
      const y = centreY + step * stepY;
      if (x < 0 || y < 0 || x >= width || y >= height) return -1;
      const label = shapeAt[y * width + x];
      if (label && label !== dotIndex + 1) met = label;
    }
    if (!met || (ring && met !== ring)) return -1;
    ring = met;
  }
  return ring - 1;
}

/** The ring's size, place and thickness against its dot's, as they are printed, give or take the slant of the page. */
function isRingOf(ring: Shape, dot: Shape): boolean {
  const printedRatio = MARK.ringRadius / MARK.dotRadius;
  const ringAcross = ring.right - ring.left + 1;
  const ringDown = ring.bottom - ring.top + 1;
  const acrossRatio = ringAcross / (dot.right - dot.left + 1);
  const downRatio = ringDown / (dot.bottom - dot.top + 1);
  const offX = Math.abs((ring.left + ring.right) / 2 - dot.sumX / dot.pixels);
  const offY = Math.abs((ring.top + ring.bottom) / 2 - dot.sumY / dot.pixels);
  const filled = ring.pixels / (ringAcross * ringDown);
  const fits = (ratio: number) => ratio > 0.68 * printedRatio && ratio < 1.45 * printedRatio;
  return fits(acrossRatio) && fits(downRatio) && offX < 0.15 * ringAcross && offY < 0.15 * ringDown && filled > 0.25 && filled < 0.62;
}

// ---------------------------------------------------------------- how the page lies in the picture

/** From a place on the sheet to a place in the picture: x = (ax + by + c) / (gx + hy + 1), and the same for y. */
export type Perspective = (place: Point) => Point;

/** The one perspective that puts the four points {@code from} on the four points {@code to}. */
export function perspective(from: Point[], to: Point[]): Perspective {
  const equations: number[][] = [];
  from.forEach((f, i) => {
    const t = to[i];
    equations.push([f.x, f.y, 1, 0, 0, 0, -f.x * t.x, -f.y * t.x, t.x]);
    equations.push([0, 0, 0, f.x, f.y, 1, -f.x * t.y, -f.y * t.y, t.y]);
  });
  const [a, b, c, d, e, f, g, h] = solve(equations);
  return ({ x, y }) => {
    const depth = g * x + h * y + 1;
    return { x: (a * x + b * y + c) / depth, y: (d * x + e * y + f) / depth };
  };
}

/** Gauss's elimination, largest number first; each equation's last entry is its right-hand side. */
function solve(equations: number[][]): number[] {
  const size = equations.length;
  for (let column = 0; column < size; column++) {
    let largest = column;
    for (let row = column + 1; row < size; row++) {
      if (Math.abs(equations[row][column]) > Math.abs(equations[largest][column])) largest = row;
    }
    [equations[column], equations[largest]] = [equations[largest], equations[column]];
    for (let row = 0; row < size; row++) {
      if (row === column) continue;
      const share = equations[row][column] / equations[column][column];
      for (let k = column; k <= size; k++) equations[row][k] -= share * equations[column][k];
    }
  }
  return equations.map((equation, i) => equation[size] / equation[i]);
}

interface FoundPage { code: string; toPicture: Perspective }

/** Every four marks that frame a page whose code can be read, whichever way up it lies. */
function pagesIn(marks: CornerMark[], brightness: Uint8Array, dark: Uint8Array, width: number, height: number): FoundPage[] {
  const pages: FoundPage[] = [];
  for (const four of foursOf(marks)) {
    const corners = clockwise(four);
    if (!corners) continue;
    for (let turn = 0; turn < 4; turn++) {
      const toPicture = perspective(MARK_CENTRES, [...corners.slice(turn), ...corners.slice(0, turn)]);
      const code = readCode(toPicture, brightness, dark, width, height);
      if (code) pages.push({ code, toPicture });
    }
  }
  return pages;
}

function foursOf<T>(things: T[]): T[][] {
  const fours: T[][] = [];
  for (let a = 0; a < things.length; a++) {
    for (let b = a + 1; b < things.length; b++) {
      for (let c = b + 1; c < things.length; c++) {
        for (let d = c + 1; d < things.length; d++) fours.push([things[a], things[b], things[c], things[d]]);
      }
    }
  }
  return fours;
}

/** Four points in clockwise order as seen in the picture; null when one lies inside the others' triangle or on their line. */
function clockwise(points: Point[]): Point[] | null {
  const middleX = points.reduce((sum, p) => sum + p.x, 0) / 4;
  const middleY = points.reduce((sum, p) => sum + p.y, 0) / 4;
  const ordered = [...points].sort((p, q) => Math.atan2(p.y - middleY, p.x - middleX) - Math.atan2(q.y - middleY, q.x - middleX));
  const turnsRight = ordered.every((p, i) => {
    const q = ordered[(i + 1) % 4];
    const r = ordered[(i + 2) % 4];
    return (q.x - p.x) * (r.y - q.y) - (q.y - p.y) * (r.x - q.x) > 100;
  });
  return turnsRight ? ordered : null;
}

/** Each square is looked at in five places. */
const LOOKS: Point[] = [{ x: 0.5, y: 0.5 }, { x: 0.3, y: 0.3 }, { x: 0.7, y: 0.3 }, { x: 0.3, y: 0.7 }, { x: 0.7, y: 0.7 }];

/**
 * The number in the printed code. Where the sharp edge of a shadow crosses it, shadowed paper looks dark beside lit paper,
 * so the squares are then told apart by their own brightness: ink in full light is still darker than paper in the shade.
 */
function readCode(toPicture: Perspective, brightness: Uint8Array, dark: Uint8Array, width: number, height: number): string | null {
  const darkSquares: boolean[] = [];
  const light: number[] = [];
  for (let row = 0; row < CODE_BLOCK.rows; row++) {
    for (let column = 0; column < CODE_BLOCK.columns; column++) {
      let darkLooks = 0;
      let lightSum = 0;
      for (const look of LOOKS) {
        const at = toPicture({ x: CODE_BLOCK.x + (column + look.x) * CODE_BLOCK.square, y: CODE_BLOCK.y + (row + look.y) * CODE_BLOCK.square });
        const x = Math.round(at.x);
        const y = Math.round(at.y);
        if (x < 0 || y < 0 || x >= width || y >= height) return null;
        darkLooks += dark[y * width + x];
        lightSum += brightness[y * width + x];
      }
      darkSquares.push(darkLooks >= 3);
      light.push(Math.max(1, lightSum / LOOKS.length));
    }
  }
  const between = Math.sqrt(Math.min(...light) * Math.max(...light));
  return codeFrom(darkSquares) ?? codeFrom(light.map((value) => value < between));
}

// ---------------------------------------------------------------- the circles

interface Photo { brightness: Uint8Array; width: number; height: number; toPicture: Perspective }

/** The share of a circle's light the pencil takes away: above this it is filled, and below {@link EMPTY_INK} it is empty. */
const FILLED_INK = 0.32;
/** The letter printed in an empty circle takes about 0.05. */
const EMPTY_INK = 0.13;
/** A circle whose printed outline is fainter than this on any of its four sides is covered, or lost in glare or the dark. */
const OUTLINE_SEEN = 0.05;
/** The outline is looked for at its own radius and just beside it, because a row is settled only to about half a step. */
const OUTLINE_RADII = [BUBBLE_RADIUS - 0.25, BUBBLE_RADIUS, BUBBLE_RADIUS + 0.25];
/** Paper that is not flat puts a row a little off its place: it is looked for up to this far, in millimetres. */
const ROW_SEARCH = 1.6;
const ROW_SEARCH_STEP = 0.4;

const AROUND = Array.from({ length: 16 }, (_, i) => ({ x: Math.cos((i * Math.PI) / 8), y: Math.sin((i * Math.PI) / 8) }));
/** Evenly spread places inside a circle of radius 1, away from its printed outline. */
const INSIDE: Point[] = [];
for (let x = -0.75; x <= 0.751; x += 0.15) for (let y = -0.75; y <= 0.751; y += 0.15) if (x * x + y * y <= 0.5625) INSIDE.push({ x, y });

function readRow(photo: Photo, row: SheetRow, rowIndex: number): RowReading {
  const printed = Array.from({ length: row.choices }, (_, choice) => bubbleCentre(rowIndex, choice));
  const offset = settle(photo, printed);
  const circles = printed.map((centre) => lookAt(photo, { x: centre.x + offset.x, y: centre.y + offset.y }));
  const marked = circles.flatMap((circle, choice) => (circle.ink >= FILLED_INK ? [choice] : []));
  if (circles.some((circle) => circle.outline < OUTLINE_SEEN)) return { marked, doubt: "HIDDEN" };
  if (circles.some((circle) => circle.ink > EMPTY_INK && circle.ink < FILLED_INK)) return { marked, doubt: "FAINT" };
  return { marked, doubt: marked.length > 1 && !row.many ? "TWO_MARKS" : null };
}

/** How far this row's printed outlines are from where the corner marks say they should be. */
function settle(photo: Photo, printed: Point[]): Point {
  let best = { x: 0, y: 0 };
  let bestScore = -Infinity;
  for (let x = -ROW_SEARCH; x <= ROW_SEARCH + 0.01; x += ROW_SEARCH_STEP) {
    for (let y = -ROW_SEARCH; y <= ROW_SEARCH + 0.01; y += ROW_SEARCH_STEP) {
      let score = -0.5 * Math.hypot(x, y);
      for (const centre of printed) {
        for (const direction of AROUND) {
          score += (brightnessAt(photo, centre.x + x + 1.35 * BUBBLE_RADIUS * direction.x, centre.y + y + 1.35 * BUBBLE_RADIUS * direction.y)
            - brightnessAt(photo, centre.x + x + BUBBLE_RADIUS * direction.x, centre.y + y + BUBBLE_RADIUS * direction.y)) / AROUND.length;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}

/**
 * {@code ink}: the share of the light its inside has lost against the paper round it; {@code outline}: how much darker its
 * printed line is than the paper just outside it, on the side where that is least, so a thumb over half a circle is noticed.
 */
function lookAt(photo: Photo, centre: Point): { ink: number; outline: number } {
  const round = (radius: number) => AROUND.map((d) => brightnessAt(photo, centre.x + radius * d.x, centre.y + radius * d.y));
  // The middle value, so a stroke that runs out of the circle does not darken what is taken for paper.
  const outside = round(1.35 * BUBBLE_RADIUS);
  const paper = Math.max(1, [...outside].sort((a, b) => a - b)[AROUND.length / 2]);
  const lines = OUTLINE_RADII.map(round);
  const perSide = AROUND.length / 4;
  const sides = [0, 1, 2, 3].map((side) => {
    const from = side * perSide;
    const darkest = Math.min(...lines.map((line) => mean(line.slice(from, from + perSide))));
    return 1 - darkest / Math.max(1, mean(outside.slice(from, from + perSide)));
  });
  const inside = mean(INSIDE.map((p) => brightnessAt(photo, centre.x + p.x * BUBBLE_RADIUS, centre.y + p.y * BUBBLE_RADIUS)));
  return { ink: 1 - inside / paper, outline: Math.min(...sides) };
}

function mean(values: number[]): number {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** The picture's brightness at a place on the sheet, between its four nearest pixels; 0 outside the picture. */
function brightnessAt({ brightness, width, height, toPicture }: Photo, sheetX: number, sheetY: number): number {
  const { x, y } = toPicture({ x: sheetX, y: sheetY });
  const left = Math.floor(x);
  const top = Math.floor(y);
  if (left < 0 || top < 0 || left + 1 >= width || top + 1 >= height) return 0;
  const shareX = x - left;
  const shareY = y - top;
  const at = top * width + left;
  return (brightness[at] * (1 - shareX) + brightness[at + 1] * shareX) * (1 - shareY)
    + (brightness[at + width] * (1 - shareX) + brightness[at + width + 1] * shareX) * shareY;
}
