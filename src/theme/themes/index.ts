import { christmas } from "./christmas";
import { halloween } from "./halloween";
import { LOOKS } from "./looks";
import { product } from "./product";
import type { SeasonalTheme, ThemeId } from "./types";

export type { SeasonalTheme, ThemeId };

/** The console's order: the nine that can take turns (Product first), then the two seasons. */
export const TURN_CHOICES: SeasonalTheme[] = [product, ...LOOKS];
export const THEME_CHOICES: SeasonalTheme[] = [...TURN_CHOICES, christmas, halloween];

export const THEMES = Object.fromEntries(THEME_CHOICES.map((t) => [t.id, t])) as Record<ThemeId, SeasonalTheme>;

/** Every CSS variable any theme sets, so switching themes (or back to Product) always clears the old ones first. */
export const SEASON_VARS: string[] = Array.from(
  new Set(Object.values(THEMES).flatMap((t) => Object.keys(t.vars))),
);

/** An unknown or missing id (an API hiccup, a value from before this theme existed) reads as Product. */
export function themeOf(id: string | null | undefined): SeasonalTheme {
  return (id != null && Object.hasOwn(THEMES, id)) ? THEMES[id as ThemeId] : THEMES.product;
}
