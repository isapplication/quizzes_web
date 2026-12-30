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

/** The skin of the open game with this PIN; null while loading, with no skin, or when the game cannot be read. */
export function useGameSkin(pin: string | null | undefined): Skin | null {
  const [skin, setSkin] = useState<Skin | null>(null);
  useEffect(() => {
    if (!pin || !/^\d{6}$/.test(pin)) return;
    let live = true;
    api<{ skin: string | null }>("/api/v1/live/skin/" + pin).then((r) => { if (live) setSkin(parseSkin(r.skin)); }).catch(() => { /* the look's own colours */ });
    return () => { live = false; };
  }, [pin]);
  return skin;
}
