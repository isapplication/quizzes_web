import type { SeasonalTheme } from "./types";

/** Pumpkin orange and a friendly purple, kid-appropriate (no black/orange horror palette). */
export const halloween: SeasonalTheme = {
  id: "halloween",
  label: "Halloween",
  about: "Friendly bats and pumpkins over Stage.",
  vars: {
    "--season-1": "#ff7518",
    "--season-2": "#6a3fa0",
    "--season-glow": "#ffd24c",
    "--season-soft": "#fff6ea",
  },
  decoration: "spooky",
};
