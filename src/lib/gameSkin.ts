import { useEffect, useState } from "react";
import { api } from "./api";

/**
 * Gap 42: game skins. A host picks one of four cosmetic skins for a live game (colours and backdrop only); the Quiz API keeps it
 * with the game and every device that has the PIN reads it. The look's own colours are "no skin".
 */
export const SKINS = [
  { value: "SUNRISE", label: "Sunrise" },
  { value: "OCEAN", label: "Ocean" },
  { value: "FOREST", label: "Forest" },
  { value: "TWILIGHT", label: "Twilight" },
] as const;

export type Skin = (typeof SKINS)[number]["value"];

/** A quiz's own theme, used as a skin: the colour of the wall and of the glow on it, each {@code #rrggbb}. */
export interface QuizColours {
  wall: string;
  glow: string;
}

/** What a live game screen is coloured with, besides its grade's look. */
export type GameSkin = Skin | QuizColours;

/** A skin the app knows, else null (anything else is drawn in the look's own colours). */
export function parseSkin(value: unknown): Skin | null {
  return SKINS.find((s) => s.value === value)?.value ?? null;
}

/** How the API colours an open game: a ready skin, or {@code QUIZ} with the two colours of the quiz's own theme. */
export interface GameColours {
  skin: string | null;
  wall?: string | null;
  glow?: string | null;
}

const COLOUR = /^#[0-9a-f]{6}$/;

/** What to draw: a skin the app knows, a quiz's theme with two whole colours, else null (the look's own colours). */
export function parseGameSkin({ skin, wall, glow }: GameColours): GameSkin | null {
  if (skin !== "QUIZ") return parseSkin(skin);
  return wall && glow && COLOUR.test(wall) && COLOUR.test(glow) ? { wall, glow } : null;
}

/** The skin of the open game with this PIN: undefined until it is known, null with no skin or when the game cannot be read. */
export function useGameSkin(pin: string | null | undefined): GameSkin | null | undefined {
  const known = !!pin && /^\d{6}$/.test(pin);
  const [read, setRead] = useState<{ pin: string; skin: GameSkin | null } | null>(null);
  useEffect(() => {
    if (!pin || !known) return;
    let live = true;
    const show = (skin: GameSkin | null) => { if (live) setRead({ pin, skin }); };
    api<GameColours>("/api/v1/live/skin/" + pin).then((r) => show(parseGameSkin(r))).catch(() => show(null));
    return () => { live = false; };
  }, [pin, known]);
  return !known ? null : read?.pin === pin ? read.skin : undefined;
}

/**
 * The picture behind a live game screen. The school's own gives way to a quiz's theme, which has its picture on the class screen
 * and none on a phone ({@code ofQuiz} left out). None until the skin is known, so a phone never fetches one it will not show.
 */
export function gameBackground(skin: GameSkin | null | undefined, ofSchool: string | null | undefined, ofQuiz: string | null = null): string | null {
  if (skin === undefined) return null;
  return skin !== null && typeof skin === "object" ? ofQuiz : ofSchool ?? null;
}
