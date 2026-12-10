import type { GameModeValue } from "@/components/Stage";
import type { PRESENTATION_PRESET } from "./presentationPreset";

/**
 * "Confidence" as a way to start a game (Part item G4): a Classic game with the Confidence bet switched on, so the teacher
 * picks it like a mode. It is not a separate scoring engine: the game server gets mode CLASSIC and confidence true, so
 * reports and the lobby line say "Classic game, Confidence on".
 */
export const CONFIDENCE_PRESET = {
  value: "CONFIDENCE" as const, label: "Confidence", trains: "Knowing what you know", time: "5–15 min", players: "1–200 players",
  text: "A Classic game where players back each answer: after answering they may bet extra points, won if right and "
    + "lost if wrong. Use it to get students thinking about how sure they are, not only what they answer.",
};

export type ModeChoice = GameModeValue | typeof CONFIDENCE_PRESET.value | typeof PRESENTATION_PRESET.value;
