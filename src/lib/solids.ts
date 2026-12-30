import type { Phrase, Say } from "./say";

/*
 * Turn and find (docs/turn-and-find-design.md in quiz-docs): the 3D object beside a question. What the server keeps and
 * checks (SolidObject.java, SolidShape.java) is read here, put into words, and laid out flat. Everything a reader is told is
 * in the picture already: a stack's heights but never their total, where a letter is but never what that part is called.
 * This file has no three.js: the 3D picture (lib/stage3d/solidScene.ts) is drawn from the same numbers.
 */

export type Point = [number, number, number];
/** A piece of a drawing: its form, then left, top, width and height. */
export type Piece = [form: "BOX" | "UP" | "DOWN" | "LEFT" | "RIGHT" | "ROUND" | "FAN", x: number, y: number, wide: number, high: number];
export interface Drawing { letter: string; pieces: Piece[] }
export interface Mark { letter: string; at: Point }
export type SolidShape = "CUBE" | "CUBOID" | "TRIANGULAR_PRISM" | "HEXAGONAL_PRISM" | "SQUARE_PYRAMID" | "TRIANGULAR_PYRAMID" | "CYLINDER" | "CONE";

/** {@code heights}: the far row first, each from left to right. {@code asks}: the side the drawings show it from. */
export interface CubeStack { kind: "CUBES"; heights: number[][]; asks?: "TOP" | "FRONT"; drawings?: Drawing[]; flatOnly?: boolean }
export interface CutSlices { kind: "SLICES"; cut: "ROUND" | "BAR"; coloured: number[]; flatOnly?: boolean }
export interface PlainSolid { kind: "SOLID"; shape: SolidShape; marks?: Mark[]; star?: Point; drawings?: Drawing[]; flatOnly?: boolean }
export type Solid = CubeStack | CutSlices | PlainSolid;

/** The limits of SolidObject.java, for the editor. */
export const SOLID_LIMITS = { side: 10, height: 6, cubes: 300, minSlices: 2, maxSlices: 12, letters: 6 };
export const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** The question types an object can sit beside (SolidObject.canSitOn). */
export const SOLID_TYPES: readonly string[] = ["QUIZ", "MULTI_SELECT", "TRUE_FALSE", "TYPE_ANSWER", "SLIDER"];

/** An object as the server sends or stores it; null for anything else, so that a question is still shown in its words. */
export function solidOf(raw: unknown): Solid | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>;
  const drawings = Array.isArray(s.drawings) ? { drawings: s.drawings as Drawing[] } : {};
  const flatOnly = s.flatOnly === true ? { flatOnly: true } : {};
  if (s.kind === "CUBES" && Array.isArray(s.heights) && Array.isArray(s.heights[0])) {
    return { kind: "CUBES", heights: s.heights as number[][], ...(s.asks === "TOP" || s.asks === "FRONT" ? { asks: s.asks } : {}), ...drawings, ...flatOnly };
  }
  if (s.kind === "SLICES" && Array.isArray(s.coloured)) return { kind: "SLICES", cut: s.cut === "BAR" ? "BAR" : "ROUND", coloured: s.coloured as number[], ...flatOnly };
  if (s.kind === "SOLID" && typeof s.shape === "string" && Object.hasOwn(SHAPES, s.shape)) {
    return {
      kind: "SOLID", shape: s.shape as SolidShape, ...(Array.isArray(s.marks) ? { marks: s.marks as Mark[] } : {}),
      ...(Array.isArray(s.star) ? { star: s.star as Point } : {}), ...drawings, ...flatOnly,
    };
  }
  return null;
}

/** The letters to answer with: on the object's parts or under its drawings. */
export const lettersOf = (s: Solid): string[] => (s.kind === "SLICES" ? [] : [...(s.kind === "SOLID" ? s.marks ?? [] : []), ...(s.drawings ?? [])].map((m) => m.letter));

/** Two objects drawn the same. Objects are written in one order by the server, so their text is enough. */
export const sameSolid = (a: unknown, b: unknown): boolean => JSON.stringify(solidOf(a)) === JSON.stringify(solidOf(b));

// ---------------------------------------------------------------- the solids

/** A flat side: which corners it joins, anticlockwise from outside. {@code bent}: a strip of a curved surface, drawn without lines. */
interface Side { corners: number[]; bent?: boolean }
export interface Body { corners: Point[]; sides: Side[] }

const box = (x: number, y: number, z: number): Point[] => [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z], [-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z]];
const BOX_SIDES = [[0, 1, 2, 3], [5, 4, 7, 6], [1, 5, 6, 2], [4, 0, 3, 7], [3, 2, 6, 7], [4, 5, 1, 0]];
const flat = (corners: Point[], sides: number[][]): Body => ({ corners, sides: sides.map((c) => ({ corners: c })) });
const ring = (count: number, radius: number, y: number): Point[] => Array.from({ length: count }, (_, i) => {
  const turn = (Math.PI * 2 * i) / count;
  return [radius * Math.cos(turn), y, -radius * Math.sin(turn)];
});
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i);

function prism(count: number, radius: number, half: number, bent: boolean): Body {
  const around = upTo(count).map((i) => ({ corners: [i, i + count, ((i + 1) % count) + count, (i + 1) % count], bent }));
  return { corners: [...ring(count, radius, half), ...ring(count, radius, -half)], sides: [{ corners: upTo(count) }, { corners: upTo(count).map((i) => 2 * count - 1 - i) }, ...around] };
}

function cone(count: number, radius: number, half: number): Body {
  return { corners: [...ring(count, radius, -half), [0, half, 0]], sides: [{ corners: upTo(count).reverse() }, ...upTo(count).map((i) => ({ corners: [i, (i + 1) % count, count], bent: true }))] };
}

/** How many strips a curved surface is drawn with. */
const STRIPS = 40;

/** The same numbers as SolidShape.java. */
export const SHAPES: Record<SolidShape, Body> = {
  CUBE: flat(box(0.8, 0.8, 0.8), BOX_SIDES),
  CUBOID: flat(box(1.1, 0.6, 0.7), BOX_SIDES),
  TRIANGULAR_PRISM: flat([[-0.9, -0.75, 1], [0.9, -0.75, 1], [0, 0.81, 1], [-0.9, -0.75, -1], [0.9, -0.75, -1], [0, 0.81, -1]], [[0, 1, 2], [4, 3, 5], [0, 3, 4, 1], [1, 4, 5, 2], [3, 0, 2, 5]]),
  HEXAGONAL_PRISM: prism(6, 0.9, 0.7, false),
  SQUARE_PYRAMID: flat([[-0.9, -0.7, 0.9], [0.9, -0.7, 0.9], [0.9, -0.7, -0.9], [-0.9, -0.7, -0.9], [0, 0.9, 0]], [[3, 2, 1, 0], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]]),
  TRIANGULAR_PYRAMID: flat([[-0.95, -0.6, 0.55], [0.95, -0.6, 0.55], [0, -0.6, -1.1], [0, 0.95, 0]], [[2, 1, 0], [0, 1, 3], [1, 2, 3], [2, 0, 3]]),
  CYLINDER: prism(STRIPS, 0.8, 0.8, true),
  CONE: cone(STRIPS, 0.9, 0.8),
};

export const isRound = (shape: SolidShape): boolean => shape === "CYLINDER" || shape === "CONE";

export type PartKind = "CORNER" | "EDGE" | "FACE" | "CURVED" | "TIP";
export interface Part { kind: PartKind; at: Point }

const twoDecimals = (v: number) => (Math.sign(v) * Math.round(Math.abs(v) * 100 + 1e-7)) / 100 + 0;
const middleOf = (points: Point[]): Point => [0, 1, 2].map((axis) => twoDecimals(points.reduce((sum, p) => sum + p[axis], 0) / points.length)) as Point;

/** Every part a letter can sit on, in the server's order, for the editor. */
export function partsOf(shape: SolidShape): Part[] {
  const { corners, sides } = SHAPES[shape];
  if (isRound(shape)) return roundParts(shape === "CONE", shape === "CONE" ? 0.9 : 0.8);
  const edges = sides.flatMap((side) => side.corners.map((from, i) => [from, side.corners[(i + 1) % side.corners.length]])).filter(([from, to]) => from < to);
  return [
    ...corners.map((c): Part => ({ kind: "CORNER", at: middleOf([c]) })),
    ...edges.map(([from, to]): Part => ({ kind: "EDGE", at: middleOf([corners[from], corners[to]]) })),
    ...sides.map((side): Part => ({ kind: "FACE", at: middleOf(side.corners.map((c) => corners[c])) })),
  ];
}

function roundParts(isCone: boolean, radius: number): Part[] {
  const ways: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const side = isCone ? radius / 2 : radius;
  return [
    { kind: isCone ? "TIP" : "FACE", at: [0, 0.8, 0] }, { kind: "FACE", at: [0, -0.8, 0] },
    ...ways.map(([x, z]): Part => ({ kind: "CURVED", at: [x * side + 0, 0, z * side + 0] })),
    ...ways.flatMap(([x, z]): Part[] => [...(isCone ? [] : [{ kind: "EDGE" as const, at: [x * radius + 0, 0.8, z * radius + 0] as Point }]), { kind: "EDGE", at: [x * radius + 0, -0.8, z * radius + 0] }]),
  ];
}

const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Point, b: Point): Point => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Point): Point => { const long = Math.hypot(...a) || 1; return [a[0] / long, a[1] / long, a[2] / long]; };

const outwards = (body: Body, side: Side): Point => { const [a, b, c] = side.corners.map((i) => body.corners[i]); return unit(cross(minus(b, a), minus(c, a))); };

/** The sides a point lies on. A letter sits on the true surface; a curved one is drawn with strips just inside it. */
function sidesAt(body: Body, at: Point): Point[] {
  return body.sides.filter((s) => Math.abs(dot(outwards(body, s), minus(at, body.corners[s.corners[0]]))) < (s.bent ? 0.012 : 0.02)).map((s) => outwards(body, s));
}

/** Whether a part can be seen from a place outside: one of the sides it lies on is turned that way. */
export function isSeenFrom(shape: SolidShape, at: Point, eye: Point): boolean {
  const way = minus(eye, at);
  return sidesAt(SHAPES[shape], at).some((side) => dot(side, way) > 0.01);
}

// ---------------------------------------------------------------- flat pictures

export interface Flat { path: string; tone: number; bent: boolean }
export interface FlatSolid { faces: Flat[]; lines: string[]; at: (p: Point) => { x: number; y: number; seen: boolean } }

/** Where a flat picture is looked at from: in front, a little to the right and above; and the corner opposite. */
export const FROM_ABOVE: Point = unit([0.5, 0.62, 1]);
export const FROM_BELOW: Point = [-FROM_ABOVE[0], -FROM_ABOVE[1], -FROM_ABOVE[2]];

/** Straight rays towards the reader, so nothing far away is drawn smaller. */
export function onPaper(p: Point, from: Point): { x: number; y: number } {
  const right = unit(cross([0, 1, 0], from));
  return { x: dot(p, right), y: -dot(p, cross(from, right)) };
}

const f = (n: number) => String(Math.round(n * 1000) / 1000);
export const pathOf = (points: { x: number; y: number }[]) => points.map((p, i) => (i ? "L" : "M") + f(p.x) + " " + f(p.y)).join("") + "Z";

/** A solid as its visible sides and the lines between them. A curved surface has only its outline. */
export function flatSolid(shape: SolidShape, from: Point): FlatSolid {
  const body = SHAPES[shape];
  const paper = body.corners.map((c) => onPaper(c, from));
  const seen = body.sides.map((side) => dot(outwards(body, side), from) > 1e-6);
  const beside = new Map<string, number[]>();
  body.sides.forEach((side, i) => side.corners.forEach((a, j) => {
    const b = side.corners[(j + 1) % side.corners.length];
    const key = Math.min(a, b) + "-" + Math.max(a, b);
    beside.set(key, [...(beside.get(key) ?? []), i]);
  }));
  const lines = [...beside].filter(([, [a, b]]) => (seen[a] || seen[b]) && (seen[a] !== seen[b] || !(body.sides[a].bent && body.sides[b].bent)))
    .map(([key]) => { const [a, b] = key.split("-").map(Number); return `M${f(paper[a].x)} ${f(paper[a].y)}L${f(paper[b].x)} ${f(paper[b].y)}`; });
  return {
    faces: body.sides.flatMap((side, i) => {
      if (!seen[i]) return [];
      const [x, y, z] = outwards(body, side);
      // Light from the upper left of the reader: 0 is the brightest side and 1 the darkest.
      return [{ path: pathOf(side.corners.map((c) => paper[c])), tone: Math.min(1, Math.max(0, 0.5 - y * 0.42 + x * 0.3 - z * 0.08)), bent: side.bent === true }];
    }),
    lines,
    at: (p) => ({ ...onPaper(p, from), seen: isSeenFrom(shape, p, [from[0] * 50, from[1] * 50, from[2] * 50]) }),
  };
}

/** One square of a cube's outside, drawn from the far ones to the near ones. {@code side}: 0 on top, 1 in front, 2 beside. */
export interface CubeFace { path: string; side: 0 | 1 | 2 }

/** A stack seen from its front right corner, or ({@code behind}) from the corner opposite, both from above. */
export function flatStack(heights: number[][], behind: boolean): { faces: CubeFace[]; box: [number, number, number, number] } {
  // Seen from behind, the stack is walked round half way: the last row is far away now and right is left.
  const seen = behind ? heights.map((row) => [...row].reverse()).reverse() : heights;
  const heightAt = (row: number, col: number) => seen[row]?.[col] ?? 0;
  const put = (x: number, y: number, z: number) => onPaper([x, y, z], FROM_ABOVE);
  const faces: CubeFace[] = [];
  const all: { x: number; y: number }[] = [];
  const add = (side: CubeFace["side"], ...corners: Point[]) => {
    const paper = corners.map(([x, y, z]) => put(x, y, z));
    all.push(...paper);
    faces.push({ path: pathOf(paper), side });
  };
  seen.forEach((row, r) => row.forEach((high, c) => {
    for (let y = 0; y < high; y++) {
      if (heightAt(r + 1, c) <= y) add(1, [c, y, r + 1], [c + 1, y, r + 1], [c + 1, y + 1, r + 1], [c, y + 1, r + 1]);
      if (heightAt(r, c + 1) <= y) add(2, [c + 1, y, r + 1], [c + 1, y, r], [c + 1, y + 1, r], [c + 1, y + 1, r + 1]);
    }
    if (high > 0) add(0, [c, high, r + 1], [c + 1, high, r + 1], [c + 1, high, r], [c, high, r]);
  }));
  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { faces, box: [left, top, Math.max(...xs) - left, Math.max(...ys) - top] };
}

const squares = (wide: number, high: number, filled: (x: number, y: number) => boolean): Piece[] =>
  upTo(high).flatMap((y) => upTo(wide).filter((x) => filled(x, y)).map((x): Piece => ["BOX", x, y, 1, 1]));

/** The three straight views of a stack, without the one the question asks for: that one is the answer. */
export function stackViews({ heights, asks }: Pick<CubeStack, "heights" | "asks">): { side: "TOP" | "FRONT" | "RIGHT"; pieces: Piece[] }[] {
  const deep = heights.length;
  const wide = heights[0].length;
  const highest = Math.max(...heights.flat());
  const front = upTo(wide).map((c) => Math.max(...heights.map((row) => row[c])));
  // From the right, the front row is on the left.
  const right = upTo(deep).map((i) => Math.max(...heights[deep - 1 - i]));
  const views: { side: "TOP" | "FRONT" | "RIGHT"; pieces: Piece[] }[] = [
    { side: "FRONT", pieces: squares(wide, highest, (x, y) => front[x] >= highest - y) },
    { side: "TOP", pieces: squares(wide, deep, (x, y) => heights[y][x] > 0) },
    { side: "RIGHT", pieces: squares(deep, highest, (x, y) => right[x] >= highest - y) },
  ];
  return views.filter((v) => v.side !== asks);
}

/** The smallest box round a drawing: left, top, width, height. */
export function boxOf(pieces: Piece[]): [number, number, number, number] {
  const left = Math.min(...pieces.map((p) => p[1]));
  const top = Math.min(...pieces.map((p) => p[2]));
  return [left, top, Math.max(...pieces.map((p) => p[1] + p[3])) - left, Math.max(...pieces.map((p) => p[2] + p[4])) - top];
}

export function piecePath([form, x, y, w, h]: Piece): string {
  const at = (...points: [number, number][]) => pathOf(points.map(([px, py]) => ({ x: x + px * w, y: y + py * h })));
  switch (form) {
    case "UP": return at([0, 1], [0.5, 0], [1, 1]);
    case "DOWN": return at([0, 0], [1, 0], [0.5, 1]);
    case "LEFT": return at([1, 0], [1, 1], [0, 0.5]);
    case "RIGHT": return at([0, 0], [1, 0.5], [0, 1]);
    case "ROUND": return `M${f(x)} ${f(y + h / 2)}a${f(w / 2)} ${f(h / 2)} 0 1 0 ${f(w)} 0a${f(w / 2)} ${f(h / 2)} 0 1 0 ${f(-w)} 0Z`;
    case "FAN": return `M${f(x)} ${f(y)}h${f(w)}a${f(w / 2)} ${f(h)} 0 0 1 ${f(-w)} 0Z`;
    default: return at([0, 0], [1, 0], [1, 1], [0, 1]);
  }
}

// ---------------------------------------------------------------- in words

const SHAPE_WORDS: Record<SolidShape, Phrase> = {
  CUBE: "Cube", CUBOID: "Cuboid", TRIANGULAR_PRISM: "Triangular prism", HEXAGONAL_PRISM: "Hexagonal prism",
  SQUARE_PYRAMID: "Square pyramid", TRIANGULAR_PYRAMID: "Triangular pyramid", CYLINDER: "Cylinder", CONE: "Cone",
};
export const shapeName = (shape: SolidShape, say: Say): string => say(SHAPE_WORDS[shape]);

/** What the picture is, in one line: never how many cubes, nor what a solid is called, which can be the question. */
export function solidTitle(s: Solid, say: Say): string {
  if (s.kind === "CUBES") return say("A stack of cubes");
  if (s.kind === "SLICES") return s.cut === "ROUND" ? say("A cake cut into equal slices") : say("A bar cut into equal pieces");
  return say("A solid");
}

/** Where a point is on a solid. The larger way comes first, so that two parts near each other are not said the same. */
export function whereText([x, y, z]: Point, say: Say): string {
  const across: [number, string][] = [[x, x > 0 ? say("on the right") : say("on the left")], [z, z > 0 ? say("at the front") : say("at the back")]];
  return [
    ...(Math.abs(y) > 0.4 ? [y > 0 ? say("at the top") : say("at the bottom")] : []),
    ...across.filter(([much]) => Math.abs(much) > 0.15).sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).map(([, way]) => way),
  ].join(", ");
}

/** The object as a list a screen reader can go through. It says what can be seen and leaves the counting to the student. */
export function solidWords(s: Solid, say: Say): string[] {
  if (s.kind === "CUBES") {
    return s.heights.map((row, i) => {
      const heights = row.join(", ");
      if (s.heights.length === 1) return say("Cubes on each place, from left to right: {heights}", { heights });
      return i === 0 ? say("Back row, cubes on each place from left to right: {heights}", { heights })
        : i === s.heights.length - 1 ? say("Front row: {heights}", { heights }) : say("Row {n}: {heights}", { n: i + 1, heights });
    });
  }
  if (s.kind === "SLICES") return s.coloured.map((c, i) => (c ? say("Slice {n}: coloured", { n: i + 1 }) : say("Slice {n}: plain", { n: i + 1 })));
  return [
    ...(s.star ? [say("The star: {where}", { where: whereText(s.star, say) })] : []),
    ...(s.marks ?? []).map((m) => m.letter + ": " + whereText(m.at, say)),
  ];
}

function pieceWord([form, , , w, h]: Piece, say: Say): string {
  if (form === "ROUND") return say("circle");
  if (form === "FAN") return say("part of a circle");
  if (form !== "BOX") return say("triangle");
  return Math.abs(w - h) < 0.01 ? say("square") : say("rectangle");
}

/** A drawing read row by row. Where all are the same small squares, the gaps between them are read too. */
export function drawingWords(pieces: Piece[], say: Say): string {
  const [left, top, wide, high] = boxOf(pieces);
  const onGrid = pieces.every(([form, , , w, h]) => form === "BOX" && w === 1 && h === 1);
  const rows = onGrid
    ? upTo(high).map((y) => upTo(wide).map((x) => (pieces.some((p) => p[1] === left + x && p[2] === top + y) ? say("square") : say("gap"))))
    : [...new Set(pieces.map((p) => p[2]))].sort((a, b) => a - b).map((y) => pieces.filter((p) => p[2] === y).sort((a, b) => a[1] - b[1]).map((p) => pieceWord(p, say)));
  return rows.map((row, i) => say("Row {n}: {heights}", { n: i + 1, heights: row.join(", ") })).join(". ");
}

// ---------------------------------------------------------------- the editor

/** What still stops the object from being published, in the server's sense (SolidObject.problem); null when it is fine. */
export function solidProblem(s: Solid | null | undefined, choices: string[]): Phrase | null {
  if (!s) return null;
  if (s.kind === "CUBES") {
    const cubes = s.heights.flat().reduce((sum, h) => sum + h, 0);
    if (cubes === 0) return "Put at least one cube in the stack.";
    if (cubes > SOLID_LIMITS.cubes) return "Use up to 300 cubes in a stack.";
  }
  if (s.kind === "SLICES" && (!s.coloured.includes(1) || !s.coloured.includes(0))) return "Colour at least one slice and leave at least one plain.";
  const letters = lettersOf(s);
  const given = choices.map((c) => c.trim()).filter(Boolean);
  const isDrawn = s.kind !== "SLICES" && !!s.drawings?.length;
  if (letters.length > 0 && (isDrawn || given.some((c) => letters.includes(c))) && (given.length !== letters.length || !letters.every((l) => given.includes(l)))) {
    return "Make the answers the letters shown with the 3D object, each one once.";
  }
  return null;
}
