import { Check, Droplet } from "lucide-react";
import type { ReactNode } from "react";
import type { Band } from "../../lib/gameLook";
import { type ArcadeItem, type ArcadeWorld, builtText, itemCardText, itemStatus } from "../../lib/arcade";

/*
 * Oasis, the Arcade engine's first theme (arcade-plan.md A7, A12), drawn Skyline-style: CSS plus a small SVG per item,
 * no game engine. Eight plots in the sand; each built item stands on its plot, captioned with its name and bonus, so
 * colour is never the only cue. The family changes the drawing, not the rules:
 *   k2   a picture-book garden (thick, round outlines, a big sun),
 *   e35  a bright oasis camp (bunting over the dunes),
 *   m68  a neon desert outpost (glowing outlines on the dark stage, a moon and a horizon grid),
 *   h912 a clean architectural oasis town (flat shapes, one thin horizon).
 * Items take the school's Brand colours (--pc, --tc, the answer colours); the grade accents (--g*) decorate the sky
 * only. Something just built grows in where motion is welcome and fades in with reduced motion (game-looks.css).
 */

/** One item's drawing, in a 48×48 box. Shapes carry classes that game-looks.css colours per family. */
export function ItemArt({ code }: { code: string }): ReactNode {
  switch (code) {
    case "PALM":
      return (
        <>
          <path className="oa-wood" d="M23 46 C22 36 23 26 26 18 L29 19 C27 27 27 36 28 46Z" />
          <path className="oa-leaf" d="M27 18 C20 10 10 12 6 18 C14 15 20 16 27 19Z" />
          <path className="oa-leaf" d="M27 18 C34 10 43 12 46 19 C39 15 33 16 27 19Z" />
          <path className="oa-leaf" d="M27 18 C24 8 16 4 11 6 C18 8 23 12 27 19Z" />
          <path className="oa-leaf" d="M27 18 C31 8 38 5 43 8 C36 9 31 13 27 19Z" />
          <circle className="oa-accent" cx="25" cy="21" r="2" />
          <circle className="oa-accent" cx="29" cy="21" r="2" />
        </>
      );
    case "POOL":
      return (
        <>
          <ellipse className="oa-stone" cx="24" cy="36" rx="21" ry="9" />
          <ellipse className="oa-water" cx="24" cy="35" rx="16" ry="6" />
          <path className="oa-shine" d="M15 34 Q19 32 23 34 M26 37 Q30 35 34 37" />
          <path className="oa-leaf" d="M8 30 C6 24 7 20 9 18 C10 22 10 26 10 30Z M40 30 C42 24 41 21 39 19 C38 23 38 26 38 30Z" />
        </>
      );
    case "GARDEN":
      return (
        <>
          <rect className="oa-wood" x="4" y="36" width="40" height="8" rx="2" />
          <circle className="oa-leaf" cx="12" cy="31" r="7" />
          <circle className="oa-leaf" cx="24" cy="28" r="8" />
          <circle className="oa-leaf" cx="36" cy="31" r="7" />
          <circle className="oa-accent" cx="20" cy="25" r="1.8" />
          <circle className="oa-accent" cx="34" cy="28" r="1.8" />
          <circle className="oa-accent" cx="11" cy="29" r="1.8" />
        </>
      );
    case "WELL":
      return (
        <>
          <path className="oa-main" d="M8 16 L24 6 L40 16Z" />
          <rect className="oa-wood" x="11" y="16" width="3" height="16" />
          <rect className="oa-wood" x="34" y="16" width="3" height="16" />
          <path className="oa-ink" d="M24 16 V27" />
          <rect className="oa-accent" x="21" y="26" width="6" height="5" rx="1" />
          <rect className="oa-stone" x="8" y="30" width="32" height="14" rx="3" />
          <path className="oa-ink" d="M8 37 H40 M18 30 V37 M30 30 V37 M14 37 V44 M24 37 V44 M34 37 V44" />
        </>
      );
    case "TENT":
      return (
        <>
          <path className="oa-main" d="M2 44 L24 8 L46 44Z" />
          <path className="oa-accent" d="M17 44 L24 26 L31 44Z" />
          <path className="oa-ink" d="M24 8 V3" />
          <path className="oa-accent" d="M24 3 L31 5 L24 7Z" />
          <path className="oa-shine" d="M10 36 L24 13 M38 36 L24 13" />
        </>
      );
    case "LANTERNS":
      return (
        <>
          <path className="oa-stone" d="M2 44 C14 40 34 40 46 44Z" />
          {[8, 24, 40].map((x) => (
            <g key={x}>
              <rect className="oa-wood" x={x - 1} y={x === 24 ? 14 : 20} width="2" height={x === 24 ? 28 : 22} />
              <rect className="oa-glow" x={x - 4} y={x === 24 ? 8 : 14} width="8" height="9" rx="2" />
              <path className="oa-ink" d={`M${x - 4} ${x === 24 ? 12.5 : 18.5} H${x + 4}`} />
            </g>
          ))}
        </>
      );
    case "MARKET":
      return (
        <>
          <rect className="oa-wood" x="8" y="18" width="3" height="26" />
          <rect className="oa-wood" x="37" y="18" width="3" height="26" />
          <path className="oa-main" d="M4 10 H44 L42 20 H6Z" />
          <path className="oa-accent" d="M12 10 H18 L17.5 20 H11.5Z M24 10 H30 L30 20 H24Z M36 10 H42 L41 20 H36.5Z" />
          <rect className="oa-stone" x="6" y="32" width="36" height="8" rx="1.5" />
          <circle className="oa-glow" cx="15" cy="30" r="3" />
          <circle className="oa-leaf" cx="24" cy="30" r="3" />
          <circle className="oa-accent" cx="33" cy="30" r="3" />
        </>
      );
    case "TOWER":
      return (
        <>
          <rect className="oa-stone" x="14" y="10" width="20" height="34" />
          <rect className="oa-main" x="12" y="6" width="24" height="6" />
          <path className="oa-ink" d="M18 14 V24 M22 14 V24 M26 14 V24 M30 14 V24" />
          <rect className="oa-accent" x="20" y="34" width="8" height="10" rx="4" />
          <rect className="oa-stone" x="6" y="30" width="10" height="14" />
          <rect className="oa-stone" x="32" y="30" width="10" height="14" />
        </>
      );
    default:
      return null;
  }
}

/** The sky and sand behind the plots, one per family; decoration only. */
function Backdrop({ band }: { band: Band }) {
  return (
    <svg className="oasis-sky" viewBox="0 0 320 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {band === "k2" && (
        <>
          <circle className="os-sun" cx="270" cy="34" r="22" />
          <path className="os-ray" d="M270 2 V8 M270 60 V66 M238 34 H244 M296 34 H302 M248 12 L252 16 M288 52 L292 56 M292 12 L288 16 M252 52 L248 56" />
        </>
      )}
      {band === "e35" && (
        <>
          <path className="os-line" d="M0 22 Q80 44 160 22 T320 22" />
          {[24, 56, 88, 120, 200, 232, 264, 296].map((x, i) => (
            <path key={x} className={i % 2 ? "os-flag-b" : "os-flag-a"} d={`M${x - 8} ${26 + (i % 4 < 2 ? 4 : 6)} l8 14 l8 -14Z`} />
          ))}
        </>
      )}
      {band === "m68" && (
        <>
          <path className="os-moon" d="M276 18 a18 18 0 1 0 14 30 a14 14 0 1 1 -14 -30Z" />
          {[[30, 20], [80, 40], [140, 14], [200, 34], [236, 10]].map(([x, y]) => (
            <circle key={x} className="os-star" cx={x} cy={y} r="1.6" />
          ))}
          <path className="os-grid" d="M0 84 H320 M0 108 H320 M0 134 H320 M60 64 L0 160 M130 62 L110 160 M200 62 L220 160 M270 62 L320 160" />
        </>
      )}
      {band === "h912" && <circle className="os-sun" cx="276" cy="36" r="14" />}
      <path className="os-dune" d="M0 62 Q60 48 130 58 T260 54 T320 58 V160 H0Z" />
    </svg>
  );
}

/**
 * The oasis. {@code variant}: "break" (above the build cards, at most 40% of a phone's height), "finish" (the end of
 * the assignment) or "mini" (under a K–2 verdict). {@code fresh}: the code of the item just built or planted, which grows
 * in.
 */
export function Oasis({ world, band, variant = "break", fresh = null }: {
  world: ArcadeWorld;
  band: Band;
  variant?: "break" | "finish" | "mini";
  fresh?: string | null;
}) {
  const label = "Your oasis: " + world.built + " of " + world.total + " built"
    + (world.built > 0 ? ". " + world.items.filter((i) => i.built).map((i) => i.name).join(", ") : "");
  return (
    <figure className={"oasis oasis-" + variant} data-band={band} aria-label={label}>
      <div className="oasis-land">
        <Backdrop band={band} />
        <ol className="oasis-plots">
          {world.items.map((i) => (
            <li key={i.code} className={"oasis-plot" + (i.built ? " is-built" : "") + (fresh === i.code ? " is-new" : "")}
                aria-hidden="true">
              {i.built ? (
                <svg className="oa-art" viewBox="0 0 48 48" focusable="false"><ItemArt code={i.code} /></svg>
              ) : <span className="oasis-empty" />}
              <span className="oasis-name">
                {i.name}{i.built && !world.auto && <b> +{i.bonus}</b>}
              </span>
            </li>
          ))}
        </ol>
      </div>
      <figcaption className="oasis-caption">{builtText(world)}</figcaption>
    </figure>
  );
}

/**
 * The build cards (A6, A7): every thing in the oasis with its name, cost and bonus. One the student cannot afford says
 * how much more water it needs, and one already built says so: the words carry it, never a grey card alone. Such cards
 * stay focusable ({@code aria-disabled}) so a screen reader still reads why.
 */
export function BuildCards({ world, busy, onBuild }: {
  world: ArcadeWorld;
  busy: boolean;
  onBuild: (item: ArcadeItem) => void;
}) {
  return (
    <ul className="oasis-cards" aria-label="Things to build">
      {world.items.map((i) => {
        const status = itemStatus(i);
        return (
          <li key={i.code}>
            <button type="button" className={"oasis-card" + (i.built ? " is-built" : status.can ? " can-build" : " needs-more")}
                    aria-disabled={!status.can || busy} aria-label={itemCardText(i) + ". " + status.text}
                    onClick={() => status.can && !busy && onBuild(i)}>
              <svg className="oa-art oasis-card-art" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                <ItemArt code={i.code} />
              </svg>
              <span className="oasis-card-text">
                <strong>{i.name}</strong>
                <span>
                  <Droplet className="inline-icon" aria-hidden="true" /> {i.cost} water · +{i.bonus} per right answer
                </span>
                <span className="oasis-card-status">
                  {i.built && <Check className="inline-icon" aria-hidden="true" />}{status.text}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
