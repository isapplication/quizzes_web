/**
 * Part run P9, team relay: the phone is sent no option words in the shared question message, and only the words of the
 * options this player holds in their own. These put them back in place. Pure, so it is tested.
 */

/** The player's own option words from their message ({"0": "A", "2": "C"}), or null when there are none. */
export function heldTexts(raw: unknown): Record<number, string> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: Record<number, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const i = Number(k);
    if (Number.isInteger(i) && i >= 0 && typeof v === "string") out[i] = v;
  }
  return out;
}

/** The choices to show: each held option's own words over the blank one; the rest stay as sent. */
export function withHeld(choices: string[], held: Record<number, string> | null | undefined): string[] {
  if (!held) return choices;
  return choices.map((c, i) => held[i] ?? c);
}
