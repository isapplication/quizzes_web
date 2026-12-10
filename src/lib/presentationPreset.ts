import type { GameModeValue } from "@/components/Stage";

/**
 * "Presentation" as a way to start a game (gap 51, staff training): a Lecture game, which has no points, no timer and no
 * leaderboard, started from a card of its own for adult groups. It is not a server mode: the game server gets mode LECTURE.
 */
export const PRESENTATION_PRESET = {
  value: "PRESENTATION" as const, label: "Presentation", trains: "Teaching a group and checking they followed",
  time: "10–45 min", players: "1–200 people",
  text: "Show slides and ask a check-in question now and then. Nothing is scored and nobody is ranked, so adults can answer "
    + "honestly. Use it for staff training, a briefing or a parents' evening.",
};

/** The server mode a way of starting a game sends. */
export function serverMode(choice: GameModeValue | "CONFIDENCE" | typeof PRESENTATION_PRESET.value): GameModeValue {
  if (choice === "CONFIDENCE") return "CLASSIC";
  if (choice === "PRESENTATION") return "LECTURE";
  return choice;
}
