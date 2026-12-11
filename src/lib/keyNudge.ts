/**
 * Part run P8 (keyboard-only editing): moving a spot on a picture with the arrow keys, as the student's pin already moves.
 * A small step, or a big one with Shift; the spot stays on the picture. Pure, so it is tested.
 */
const SMALL = 0.02;
const BIG = 0.1;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** The point after an arrow key, or null for any other key (so the key keeps its usual job). */
export function nudge(key: string, shift: boolean, at: { x: number; y: number }): { x: number; y: number } | null {
  const step = shift ? BIG : SMALL;
  const by: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
  const d = by[key];
  if (!d) return null;
  return { x: Math.round(clamp01(at.x + d[0]) * 1000) / 1000, y: Math.round(clamp01(at.y + d[1]) * 1000) / 1000 };
}

/** Where a spot added from the keyboard goes: the middle, moved along a little for each spot already there so none hide another. */
export function middleSpot(already: number): { x: number; y: number } {
  const off = (already % 5) * 0.06;
  return { x: clamp01(0.5 + off), y: clamp01(0.5 + off) };
}
