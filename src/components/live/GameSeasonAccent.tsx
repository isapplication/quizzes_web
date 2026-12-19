import type { CSSProperties } from "react";
import type { SeasonalTheme } from "@/theme/themes/types";

/**
 * The seasonal site theme's decorative accent on a live game screen: a few falling snowflakes for Christmas,
 * drifting bats and bobbing pumpkins for Halloween — nothing for Product. Paints inside `.gl` behind the grade's
 * own scene art and all content (game-looks.css), so the per-grade look is never covered. GameLook.tsx skips it
 * in quiet mode and on the class simulator's compact frames, the same as Scene.
 */
export function GameSeasonAccent({ decoration }: { decoration: SeasonalTheme["decoration"] }) {
  if (decoration === "none") return null;
  return (
    <div className="gl-season" aria-hidden="true">
      {decoration === "snow" ? <Snow /> : <Spooky />}
    </div>
  );
}

function Snow() {
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <span key={i} className="gl-snowflake" style={{ "--i": i } as CSSProperties}>❄</span>
      ))}
    </>
  );
}

function Spooky() {
  return (
    <>
      {Array.from({ length: 3 }, (_, i) => (
        <span key={"b" + i} className="gl-bat" style={{ "--i": i } as CSSProperties}>🦇</span>
      ))}
      {Array.from({ length: 3 }, (_, i) => (
        <span key={"p" + i} className="gl-pumpkin" style={{ "--i": i } as CSSProperties}>🎃</span>
      ))}
    </>
  );
}
