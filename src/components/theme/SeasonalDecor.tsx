"use client";

import { useSiteTheme, useSiteThemeOptions, type SiteThemeOptions } from "@/theme/ThemeProvider";
import { SeasonalMusic } from "@/components/theme/SeasonalMusic";
import { CabinArt, FoxArt, GiftArt, SleighArt, SleighGifts, SnowmanArt, StockingArt, TreeArt } from "@/components/theme/ChristmasArt";
import "@/theme/seasonal.css";

/**
 * The chrome's decorative seasonal accent: a rich winter scene for Christmas (snow, Santa's sleigh, string lights,
 * trees, cabin, snowman), drifting bats and bobbing pumpkins for Halloween (playful, never scary) — nothing for
 * Product. Fixed, behind the page's content (seasonal.css) and hidden from assistive tech; skips motion under
 * prefers-reduced-motion (seasonal.css).
 *
 * Mount once per chrome surface (SiteChrome's PublicShell/public layout, AppFrame) — never on a live game screen:
 * those compose the theme their own way, inside GameLook, so this and that never draw at once.
 */
export function SeasonalDecor() {
  const theme = useSiteTheme();
  const options = useSiteThemeOptions();
  if (theme.decoration === "none") return null;
  const lights = theme.decoration === "snow" && options.elements.includes("LIGHTS");
  return (
    <>
      <div className="season-decor" aria-hidden="true" data-decor={theme.decoration}>
        {theme.decoration === "snow" ? <WinterWonderland options={options} /> : <Spooky />}
      </div>
      {lights && <StringLights />}
      {theme.decoration === "snow" && options.music && <SeasonalMusic />}
    </>
  );
}

/** Its own layer: above the sticky header (z-index 10) so the bulbs show, below dialogs and toasts. */
function StringLights() {
  return (
    <div className="season-lights-layer" aria-hidden="true">
      <span className="season-lights">
        {Array.from({ length: 20 }, (_, i) => (
          <span key={`l${i}`} className={`season-bulb season-bulb-${i % 4}`} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </span>
    </div>
  );
}

/** Only the decorations the platform admin switched on (Settings tab); the music is its own switch. */
function WinterWonderland({ options }: { options: SiteThemeOptions }) {
  const on = (e: SiteThemeOptions["elements"][number]) => options.elements.includes(e);
  return (
    <>
      {on("SNOW") && Array.from({ length: 21 }, (_, i) => (
        <span key={`s${i}`} className={`snowflake snowflake-${["s", "m", "l"][i % 3]}`} style={{ "--i": i } as React.CSSProperties}>❄</span>
      ))}
      {on("SLEIGH") && <span className="season-sleigh"><SleighArt size={64} /></span>}
      {on("SLEIGH") && <SleighGifts />}
      {on("SCENE") && (
        <>
          <span className="season-ground" />
          <span className="season-tree" style={{ left: "4%" }}><TreeArt size={52} /></span>
          <span className="season-tree" style={{ left: "14%" }}><TreeArt size={38} /></span>
          <span className="season-tree" style={{ right: "6%" }}><TreeArt size={60} /></span>
          <span className="season-tree" style={{ right: "18%" }}><TreeArt size={36} /></span>
          <span className="season-scene-el" style={{ left: "38%" }}><CabinArt size={44} /></span>
          <span className="season-scene-el" style={{ left: "55%" }}><SnowmanArt size={46} /></span>
          <span className="season-fox"><FoxArt size={42} /></span>
          <span className="season-scene-el" style={{ left: "48%" }}><GiftArt size={22} /></span>
          <span className="season-scene-el" style={{ right: "32%" }}><StockingArt size={28} /></span>
        </>
      )}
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
