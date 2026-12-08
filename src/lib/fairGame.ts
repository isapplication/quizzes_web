/** The fair-game guarantee (wave 1, F11): pure helpers for the classroom screen and the game report. */

/** The most guests the game server lets a teacher allow in one game. */
export const MAX_GUEST_CAP = 2000;

/** The guest limit "Let more guests in" raises to: 30 more, up to the game server's ceiling. */
export function raisedCap(cap: number): number {
  return Math.min(MAX_GUEST_CAP, Math.max(1, cap) + 30);
}

/** A game report's fair-play summary, as the Quiz API sends it. */
export interface FairPlay {
  flaggedPlayers: number;
  suspectedBots: number;
  players: { name: string; guest: boolean; flags: number; suspected: boolean }[];
  /** Guests held back after a burst of near-identical names, and how many the teacher let in or removed (0 when absent). */
  heldGuests?: number;
  heldAdmitted?: number;
  heldRemoved?: number;
}

/** The report's one line: "No suspected bots", or how many players were flagged and how many look like bots. */
export function fairPlayLine(fair: FairPlay | null | undefined): string {
  if (!fair || fair.flaggedPlayers === 0) return "No suspected bots";
  const flagged = `${fair.flaggedPlayers} ${fair.flaggedPlayers === 1 ? "player" : "players"} flagged`;
  if (fair.suspectedBots === 0) return flagged;
  return `${flagged}, ${fair.suspectedBots} suspected ${fair.suspectedBots === 1 ? "bot" : "bots"}`;
}

/**
 * The report's held-guests note: "10 guests held back: 5 let in, 5 removed", with "never let in" for any still waiting
 * when the game ended. Null when nobody was held (or the game was recorded before these counts were kept).
 */
export function heldGuestsLine(fair: FairPlay | null | undefined): string | null {
  const held = fair?.heldGuests ?? 0;
  if (held <= 0) return null;
  const admitted = fair?.heldAdmitted ?? 0;
  const removed = fair?.heldRemoved ?? 0;
  const waiting = Math.max(0, held - admitted - removed);
  const parts = [
    admitted > 0 ? `${admitted} let in` : null,
    removed > 0 ? `${removed} removed` : null,
    waiting > 0 ? `${waiting} never let in` : null,
  ].filter(Boolean);
  return `${held} ${held === 1 ? "guest" : "guests"} held back: ${parts.join(", ")}`;
}
