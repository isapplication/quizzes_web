export type ThemeId = "product" | "paper" | "blocks" | "glass" | "bold" | "arcade" | "clay" | "space" | "sketch" | "christmas" | "halloween";

/**
 * A site theme. None replaces the school's own Brand colours (theme/tokens.css's --pc/--sc/etc.): a seasonal one adds CSS
 * variables and an accent on top (SeasonalDecor), and one with a {@code scene} dresses every page (theme/looks.css).
 * Product sets nothing and draws nothing: it is the look the app has without a theme.
 */
export interface SeasonalTheme {
  id: ThemeId;
  label: string;
  about: string;
  vars: Record<string, string>;
  decoration: "none" | "snow" | "spooky";
  /** Dressed by theme/looks.css and drawn by LookScene. */
  scene?: boolean;
}
