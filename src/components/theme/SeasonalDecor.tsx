"use client";

import { useSiteTheme } from "@/theme/ThemeProvider";
import "@/theme/seasonal.css";

/**
 * The chrome's decorative seasonal accent: gentle falling snow for Christmas, a few drifting bats and bobbing
 * pumpkins for Halloween (playful, never scary) — nothing for Product. Fixed, behind interaction (pointer-events
 * none) and hidden from assistive tech; skips motion under prefers-reduced-motion (seasonal.css).
 *
 * Mount once per chrome surface (SiteChrome's PublicShell/public layout, AppFrame) — never on a live game screen:
 * those compose the theme their own way, inside GameLook, so this and that never draw at once.
 */
export function SeasonalDecor() {
  const theme = useSiteTheme();
  if (theme.decoration === "none") return null;
  return (
    <div className="season-decor" aria-hidden="true" data-decor={theme.decoration}>
      {theme.decoration === "snow" ? <Snowflakes /> : <Spooky />}
    </div>
  );
}

function Snowflakes() {
  return (
    <>
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className="snowflake" style={{ "--i": i } as React.CSSProperties}>❄</span>
      ))}
    </>
  );
}

function Spooky() {
  return (
    <>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={"b" + i} className="season-bat" style={{ "--i": i } as React.CSSProperties}>🦇</span>
      ))}
      {Array.from({ length: 4 }, (_, i) => (
        <span key={"p" + i} className="season-pumpkin" style={{ "--i": i } as React.CSSProperties}>🎃</span>
      ))}
    </>
  );
}
