export type ThemeId = "product" | "christmas" | "halloween";

/**
 * A seasonal site theme: additive CSS variables (never a replacement for the school's own Brand colours,
 * theme/tokens.css's --pc/--sc/etc.) plus which decorative accent the chrome draws on top (SeasonalDecor).
 * Product sets no variables and draws nothing, so it looks exactly as it does today.
 */
export interface SeasonalTheme {
  id: ThemeId;
  label: string;
  vars: Record<string, string>;
  decoration: "none" | "snow" | "spooky";
}
