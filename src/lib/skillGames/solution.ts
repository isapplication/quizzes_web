import type { Phrase, Say } from "@/lib/say";

/** With a real minus sign, which screen readers say. */
export const signed = (n: number) => String(n).replace("-", "−");

/** y = 2x − 1, written as in class. */
export function equation({ slope, start }: { slope: number; start: number }): string {
  if (slope === 0) return "y = " + signed(start);
  const across = slope === 1 ? "x" : slope === -1 ? "−x" : signed(slope) + "x";
  return "y = " + across + (start === 0 ? "" : start > 0 ? " + " + start : " − " + -start);
}

const texts = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);
const CARD_NAMES: Record<string, Phrase> = { F: "Forward", L: "Turn left", R: "Turn right", J: "Jump" };

/**
 * One way to solve a skill game, in words, as the server sends it in the answer key and to the teacher's editor. Every game
 * names its solution differently, so the fields say which game it is.
 */
export function solutionText(solution: Record<string, unknown> | null | undefined, say: Say): string | null {
  if (!solution) return null;
  const { row, cups, slope, start, protons, neutrons, electrons, gates, names, parts, mix, guess, angle, power, count, cards } = solution;
  if (row) return texts(row).map((shape) => say(shape as Phrase)).join(", ");
  if (cups) return texts(cups).join(" + ");
  if (slope !== undefined) return equation({ slope: Number(slope), start: Number(start) });
  if (protons !== undefined) return `${say("Protons")} ${protons}, ${say("Neutrons")} ${neutrons}, ${say("Electrons")} ${electrons}`;
  if (gates) return texts(gates).join(", ");
  if (names) return texts(names).join(" → ");
  if (parts) return texts(parts).join("");
  if (mix) { const [red, green, blue] = texts(mix); return `${say("Red light")} ${red}, ${say("Green light")} ${green}, ${say("Blue light")} ${blue}`; }
  if (guess !== undefined) return "x = " + guess;
  if (angle !== undefined) return `${say("Angle")} ${angle}°, ${say("Speed")} ${power} m/s`;
  if (count !== undefined) return String(count);
  if (cards) return texts(cards).map((card) => (CARD_NAMES[card] ? say(CARD_NAMES[card]) : say("Repeat {n} times", { n: card }))).join(", ");
  return null;
}
