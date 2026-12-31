/*
 * What a share of the marks is called. One scale for all skill games, the same as the game samples the school saw:
 * 90 % A, 80 % B, 70 % C, 60 % D. The gradebook gets the percentage only; letters and stars are for people.
 */

const LETTERS: [number, string][] = [[90, "A"], [80, "B"], [70, "C"], [60, "D"]];

/** A to D, or null below 60 %: "Needs practice". */
export const gradeLetter = (percent: number): string | null => LETTERS.find(([from]) => percent >= from)?.[1] ?? null;

export const MOST_STARS = 5;

/** 5 for an A down to 2 for a D; 1 for less, and none for no marks at all. */
export function starsFor(percent: number): number {
  if (percent <= 0) return 0;
  const at = LETTERS.findIndex(([from]) => percent >= from);
  return at === -1 ? 1 : MOST_STARS - at;
}
