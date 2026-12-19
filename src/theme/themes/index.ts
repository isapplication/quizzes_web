import { christmas } from "./christmas";
import { halloween } from "./halloween";
import { product } from "./product";
import type { SeasonalTheme, ThemeId } from "./types";

export type { SeasonalTheme, ThemeId };

export const THEMES: Record<ThemeId, SeasonalTheme> = { product, christmas, halloween };

/** Every CSS variable any theme sets, so switching themes (or back to Product) always clears the old ones first. */
export const SEASON_VARS: string[] = Array.from(
  new Set(Object.values(THEMES).flatMap((t) => Object.keys(t.vars))),
);

/** An unknown or missing id (an API hiccup, a value from before this theme existed) reads as Product. */
export function themeOf(id: string | null | undefined): SeasonalTheme {
  return (id != null && id in THEMES) ? THEMES[id as ThemeId] : THEMES.product;
}

/** The platform console's theme picker, in a stable order (Product first). */
export const THEME_CHOICES: SeasonalTheme[] = [THEMES.product, THEMES.christmas, THEMES.halloween];
