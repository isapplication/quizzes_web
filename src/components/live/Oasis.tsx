import { Check, Droplet, Gem, Package } from "lucide-react";
import type { ReactNode } from "react";
import type { Band } from "../../lib/gameLook";
import { type ArcadeItem, type ArcadeWorld, builtText, type Game, itemCardText, itemStatus, wordsOf } from "../../lib/arcade";

/** Part run P26: the resource's icon: a drop of water, a pearl (a gem), or Caravan's supplies (a pack). */
export function ResourceIcon({ game }: { game?: Game }) {
  return game === "PEARL_DIVE" ? <Gem className="inline-icon" aria-hidden="true" />
    : game === "CARAVAN" ? <Package className="inline-icon" aria-hidden="true" />
    : <Droplet className="inline-icon" aria-hidden="true" />;
}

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
    // Part run P26: Pearl Dive's gear, drawn with the same classes so a school's colours apply.
    case "ROPE":
      return (
        <>
          <ellipse className="oa-wood" cx="24" cy="40" rx="18" ry="6" />
          <ellipse className="oa-wood" cx="24" cy="34" rx="16" ry="5.5" />
          <ellipse className="oa-wood" cx="24" cy="28" rx="14" ry="5" />
          <ellipse className="oa-stone" cx="24" cy="28" rx="6" ry="2" />
          <rect className="oa-wood" x="22" y="6" width="4" height="20" rx="2" />
        </>
      );
    case "WEIGHT":
      return (
        <>
          <path className="oa-ink" d="M24 4 V16" />
          <path className="oa-stone" d="M12 44 L16 18 H32 L36 44Z" />
          <rect className="oa-accent" x="20" y="14" width="8" height="6" rx="2" />
        </>
      );
    case "CLIP":
      return (
        <>
          <path className="oa-main" d="M8 30 C8 10 40 10 40 30 L34 30 C34 18 14 18 14 30Z" />
          <circle className="oa-accent" cx="11" cy="32" r="6" />
          <circle className="oa-accent" cx="37" cy="32" r="6" />
        </>
      );
    case "BASKET":
      return (
        <>
          <path className="oa-wood" d="M8 22 H40 L36 44 H12Z" />
          <path className="oa-ink" d="M10 30 H38 M11 37 H37 M18 22 V44 M24 22 V44 M30 22 V44" />
          <circle className="oa-shine" cx="18" cy="18" r="4" />
          <circle className="oa-shine" cx="27" cy="16" r="4" />
          <circle className="oa-shine" cx="34" cy="19" r="3.5" />
        </>
      );
    case "BOAT":
      return (
        <>
          <path className="oa-wood" d="M4 30 H44 L38 42 H10Z" />
          <path className="oa-ink" d="M8 34 H40" />
          <path className="oa-water" d="M0 44 Q8 40 16 44 T32 44 T48 44 V48 H0Z" />
        </>
      );
    case "SAIL":
      return (
        <>
          <rect className="oa-wood" x="22" y="4" width="3" height="36" />
          <path className="oa-main" d="M25 6 L44 34 H25Z" />
          <path className="oa-accent" d="M22 10 L6 32 H22Z" />
          <path className="oa-wood" d="M6 40 H42 L38 46 H10Z" />
        </>
      );
    case "LANTERN":
      return (
        <>
          <path className="oa-ink" d="M24 4 V10" />
          <rect className="oa-main" x="15" y="10" width="18" height="5" rx="1.5" />
          <rect className="oa-glow" x="16" y="15" width="16" height="20" rx="3" />
          <path className="oa-ink" d="M20 15 V35 M28 15 V35" />
          <rect className="oa-main" x="15" y="35" width="18" height="5" rx="1.5" />
        </>
      );
    case "CHEST":
      return (
        <>
          <path className="oa-wood" d="M6 22 C6 10 42 10 42 22Z" />
          <rect className="oa-wood" x="6" y="22" width="36" height="20" rx="2" />
          <path className="oa-ink" d="M6 26 H42" />
          <rect className="oa-accent" x="21" y="24" width="6" height="8" rx="1" />
          <circle className="oa-shine" cx="14" cy="34" r="3" />
          <circle className="oa-shine" cx="34" cy="34" r="3" />
        </>
      );
    // Part run P26: Caravan's gear, drawn with the same classes so a school's colours apply.
    case "WATERSKIN":
      return (
        <>
          <path className="oa-wood" d="M24 6 C14 6 10 18 10 28 C10 38 16 44 24 44 C32 44 38 38 38 28 C38 18 34 6 24 6Z" />
          <circle className="oa-accent" cx="24" cy="10" r="3.5" />
          <path className="oa-ink" d="M20 10 L20 16 M28 10 L28 16" />
        </>
      );
    case "SADDLE":
      return (
        <>
          <path className="oa-wood" d="M6 28 C6 20 14 14 24 14 C34 14 42 20 42 28 L38 34 H10Z" />
          <rect className="oa-accent" x="16" y="30" width="16" height="8" rx="2" />
          <path className="oa-ink" d="M10 28 H38" />
        </>
      );
    case "GUIDE":
      return (
        <>
          <rect className="oa-wood" x="10" y="10" width="28" height="28" rx="3" />
          <path className="oa-ink" d="M14 16 H34 M14 22 H34 M14 28 H28" />
          <circle className="oa-accent" cx="34" cy="32" r="4" />
        </>
      );
    case "WHEEL":
      return (
        <>
          <circle className="oa-wood" cx="24" cy="24" r="18" />
          <circle className="oa-stone" cx="24" cy="24" r="12" />
          <path className="oa-ink" d="M24 6 V42 M6 24 H42 M10.5 10.5 L37.5 37.5 M37.5 10.5 L10.5 37.5" />
          <circle className="oa-accent" cx="24" cy="24" r="4" />
        </>
      );
    case "CAMEL":
      return (
        <>
          <path className="oa-wood" d="M6 40 Q6 30 14 28 Q16 18 24 18 Q26 10 32 12 Q36 14 34 20 Q40 20 42 28 Q44 34 38 40Z" />
          <circle className="oa-ink" cx="36" cy="18" r="1.6" />
          <path className="oa-ink" d="M10 40 V44 M18 40 V44 M30 40 V44 M38 40 V44" />
        </>
      );
    case "GOODS":
      return (
        <>
          <rect className="oa-wood" x="6" y="26" width="16" height="16" rx="2" />
          <rect className="oa-wood" x="26" y="26" width="16" height="16" rx="2" />
          <rect className="oa-accent" x="14" y="10" width="20" height="14" rx="2" />
          <path className="oa-ink" d="M6 34 H22 M26 34 H42 M14 17 H34" />
        </>
      );
    default:
      return null;
  }
}

/** The sky and sand behind the plots, one per family; decoration only. */
function Backdrop({ band, game }: { band: Band; game?: Game }) {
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
      {game === "PEARL_DIVE"
        ? <path className="os-dune os-sea" d="M0 60 Q20 52 40 60 T80 60 T120 60 T160 60 T200 60 T240 60 T280 60 T320 60 V160 H0Z" />
        : <path className="os-dune" d="M0 62 Q60 48 130 58 T260 54 T320 58 V160 H0Z" />}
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
  const label = "Your " + wordsOf(world.game).world + ": " + world.built + " of " + world.total + " built"
    + (world.built > 0 ? ". " + world.items.filter((i) => i.built).map((i) => i.name).join(", ") : "");
  return (
    <figure className={"oasis oasis-" + variant} data-band={band} aria-label={label}>
      <div className="oasis-land">
        <Backdrop band={band} game={world.game} />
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
        const status = itemStatus(i, world.game);
        return (
          <li key={i.code}>
            <button type="button" className={"oasis-card" + (i.built ? " is-built" : status.can ? " can-build" : " needs-more")}
                    aria-disabled={!status.can || busy} aria-label={itemCardText(i, world.game) + ". " + status.text}
                    onClick={() => status.can && !busy && onBuild(i)}>
              <svg className="oa-art oasis-card-art" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
                <ItemArt code={i.code} />
              </svg>
              <span className="oasis-card-text">
                <strong>{i.name}</strong>
                <span>
                  <ResourceIcon game={world.game} /> {i.cost} {wordsOf(world.game).resource} · +{i.bonus} per right answer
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
