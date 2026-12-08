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
}

/** The report's one line: "No suspected bots", or how many players were flagged and how many look like bots. */
export function fairPlayLine(fair: FairPlay | null | undefined): string {
  if (!fair || fair.flaggedPlayers === 0) return "No suspected bots";
  const flagged = `${fair.flaggedPlayers} ${fair.flaggedPlayers === 1 ? "player" : "players"} flagged`;
  if (fair.suspectedBots === 0) return flagged;
  return `${flagged}, ${fair.suspectedBots} suspected ${fair.suspectedBots === 1 ? "bot" : "bots"}`;
}
