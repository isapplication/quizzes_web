/**
 * Part run P10: a drawing for Show your work. The student draws on a square pad (the whiteboard's 0 to 1000 board, gap 25),
 * with room for a whole working-out; it is turned into a PNG picture and sent as a photo, which the API checks and writes
 * again like any photo. Pure parts here, so they are tested.
 */
import { BOARD, pointCount, type Stroke } from "./board";

export const WORK_MAX_STROKES = 300;
export const WORK_MAX_POINTS = 6000;
/** The picture sent: a square this many pixels a side. */
export const WORK_PICTURE = 800;

/** Whether one more point, or one more stroke, still fits the pad. */
export function canAddWorkPoint(strokes: Stroke[], newStroke: boolean): boolean {
  if (pointCount(strokes) + 1 > WORK_MAX_POINTS) return false;
  return !(newStroke && strokes.length >= WORK_MAX_STROKES);
}

/** A stroke's points as [x, y] pairs in a picture {@code size} pixels a side. */
export function toPicture(stroke: Stroke, size: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < stroke.length; i += 2) out.push([(stroke[i] / BOARD) * size, (stroke[i + 1] / BOARD) * size]);
  return out;
}

/** The pen's width in the picture: the pad's 8 board units, scaled. */
export function penWidth(size: number): number {
  return Math.max(2, Math.round((8 / BOARD) * size));
}
