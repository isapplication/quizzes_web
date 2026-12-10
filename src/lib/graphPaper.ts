/**
 * Gap 52, graphing questions: a pin question on a picture of a coordinate grid. The teacher draws the grid here (the page
 * turns it into a PNG and adds it as the question's picture), then puts the correct circle on it as for any pin answer. This
 * file holds the pure parts: the ranges, the tick marks, the description for screen readers, and turning a pin's place on the
 * picture back into graph coordinates so the teacher can read "(3, 4)" for it. Nothing here is sent to the server.
 */
export interface Range {
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
}

export const MAX_SPAN = 40;

/** What is wrong with these ranges, in plain words; null when they are fine. */
export function rangeProblem(r: Range): string | null {
  for (const v of [r.xMin, r.xMax, r.yMin, r.yMax]) {
    if (!Number.isInteger(v)) return "Use whole numbers for the graph's ends.";
  }
  if (r.xMin >= r.xMax || r.yMin >= r.yMax) return "Each axis must end higher than it starts.";
  if (r.xMax - r.xMin > MAX_SPAN || r.yMax - r.yMin > MAX_SPAN) return `Each axis can span at most ${MAX_SPAN} units.`;
  if (Math.abs(r.xMin) > 1000 || Math.abs(r.xMax) > 1000 || Math.abs(r.yMin) > 1000 || Math.abs(r.yMax) > 1000) {
    return "Keep the numbers between -1000 and 1000.";
  }
  return null;
}

/** The whole-number tick marks on an axis from {@code min} to {@code max}: every unit, or every 2, 5 or 10 on a long axis. */
export function ticks(min: number, max: number): number[] {
  const span = max - min;
  const step = span <= 12 ? 1 : span <= 24 ? 2 : span <= 30 ? 5 : 5;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) out.push(v);
  return out;
}

/** The alternative text for the picture. */
export function graphAlt(r: Range): string {
  return `A coordinate grid with x from ${r.xMin} to ${r.xMax} and y from ${r.yMin} to ${r.yMax}.`;
}

/** A pin's place on the picture (0 to 1 across and down, from the top left) as the graph point it sits on, to one decimal. */
export function pointToGraph(x: number, y: number, r: Range): { x: number; y: number } {
  const round = (n: number) => Math.round(n * 10) / 10;
  return { x: round(r.xMin + x * (r.xMax - r.xMin)), y: round(r.yMax - y * (r.yMax - r.yMin)) };
}

export function pointText(p: { x: number; y: number }): string {
  return `(${p.x}, ${p.y})`;
}
