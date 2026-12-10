/** Gap 25: the live whiteboard. A drawing is strokes of whole numbers x1, y1, x2, y2, ... each 0 to 1000 (a square). */
export const BOARD = 1000;
export const MAX_STROKES = 30;
export const MAX_POINTS = 400;

export type Stroke = number[];

/** A pointer position inside a box of this size, as whole numbers on the 0 to 1000 board (outside is clamped to the edge). */
export function boardPoint(x: number, y: number, width: number, height: number): [number, number] {
  const scale = (v: number, size: number) => Math.min(BOARD, Math.max(0, Math.round((v / Math.max(1, size)) * BOARD)));
  return [scale(x, width), scale(y, height)];
}

export function pointCount(strokes: Stroke[]): number {
  return strokes.reduce((n, s) => n + s.length / 2, 0);
}

/** Whether one more point, or one more stroke, still fits what the server accepts. */
export function canAddPoint(strokes: Stroke[], newStroke: boolean): boolean {
  if (pointCount(strokes) + 1 > MAX_POINTS) return false;
  return !(newStroke && strokes.length >= MAX_STROKES);
}

/** An SVG path for one stroke; a single point is drawn as a dot. */
export function strokePath(stroke: Stroke): string {
  if (stroke.length < 2) return "";
  const [x0, y0] = stroke;
  if (stroke.length === 2) return `M${x0} ${y0}l0.1 0`;
  let d = `M${x0} ${y0}`;
  for (let i = 2; i + 1 < stroke.length; i += 2) d += `L${stroke[i]} ${stroke[i + 1]}`;
  return d;
}
