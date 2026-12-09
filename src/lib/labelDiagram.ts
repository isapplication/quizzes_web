/**
 * Gap 7, label a diagram: the pure moves behind the player's form. {@code placed[label]} is the spot a label sits on
 * (indexes into the shown labels and the spots), or -1 while it is still in the bank. A spot holds one label. The server
 * decides the score; this only shapes what the player sees and sends.
 */

/** Nothing placed yet. */
export const nonePlaced = (count: number): number[] => Array.from({ length: count }, () => -1);

/** The label on {@code spot}, or -1 when it is empty. */
export const labelOn = (placed: number[], spot: number): number => placed.indexOf(spot);

/**
 * Puts {@code label} on {@code spot}. A label already there swaps places with it: it moves to where {@code label} came
 * from, or back to the bank when {@code label} came from the bank.
 */
export function place(placed: number[], label: number, spot: number): number[] {
  const from = placed[label];
  const other = labelOn(placed, spot);
  return placed.map((s, i) => (i === label ? spot : i === other ? from : s));
}

/** Takes {@code label} off its spot, back to the bank. */
export const unplace = (placed: number[], label: number): number[] => placed.map((s, i) => (i === label ? -1 : s));

/** Every label is on a spot. */
export const allPlaced = (placed: number[]): boolean => placed.length > 0 && placed.every((s) => s >= 0);

/** The answer as the server takes it: each shown label's place to its spot. */
export function answerOf(placed: number[]): Record<number, number> {
  const out: Record<number, number> = {};
  placed.forEach((spot, label) => { out[label] = spot; });
  return out;
}

/** A label's line in the results: how many put it on its own spot ({@code placements[label][spot]}). */
export function rightOnSpot(placements: number[][] | undefined, label: number): number {
  return placements?.[label]?.[label] ?? 0;
}
