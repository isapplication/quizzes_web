import type { SeasonalTheme } from "./types";

/** Berry red and pine green, a warm gold glow for the decorative snow. Playful, never a full colour replacement. */
export const christmas: SeasonalTheme = {
  id: "christmas",
  label: "Christmas",
  about: "Snow, lights and a winter scene over Stage.",
  vars: {
    "--season-1": "#c0392b",
    "--season-2": "#1f8a4c",
    "--season-glow": "#ffd700",
    "--season-soft": "#fff5f0",
  },
  decoration: "snow",
};
