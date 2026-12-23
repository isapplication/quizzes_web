import type { CSSProperties } from "react";
import type { Band } from "../../lib/gameLook";
import { useSay } from "@/lib/say";
import { type BrawlState, energyPercent, energyText, type MonsterKind } from "../../lib/combat";

/*
 * Monster Brawl's screen (consent-gated-games-plan.md C2): the class against one monster the game made up, drawn as a
 * round cartoon in flat colour. There are no weapons, no teeth, no blood and no horror: a right answer takes energy off
 * the monster, and when its energy runs out it sits down and naps. Nobody plays against a classmate, so no part of this
 * screen can name a player — the server's `combat` field holds no player either.
 *
 * Every number is also written out, so colour and the bar are never the only cue, and the monster is decoration
 * (aria-hidden) beside a figure caption that says the same thing in words.
 */

/** One monster, drawn in the team-free game accent (currentColor) with a plain, friendly face. */
function Face({ kind, resting }: { kind: MonsterKind; resting: boolean }) {
  const eyes = resting
    ? (
      <>
        <path className="brawl-ink" d="M34 44 q5 5 10 0" />
        <path className="brawl-ink" d="M56 44 q5 5 10 0" />
      </>
    )
    : (
      <>
        <circle className="brawl-white" cx="39" cy="44" r="8" />
        <circle className="brawl-white" cx="61" cy="44" r="8" />
        <circle className="brawl-ink-fill" cx="39" cy="45" r="3.4" />
        <circle className="brawl-ink-fill" cx="61" cy="45" r="3.4" />
      </>
    );
  const mouth = resting
    ? <path className="brawl-ink" d="M43 62 q7 4 14 0" />
    : <path className="brawl-ink" d="M40 60 q10 9 20 0" />;
  return (
    <svg className="brawl-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {kind === "SPROUT" && (
        <>
          <path className="brawl-leaf" d="M50 24 q-16 -12 -20 2 q14 8 20 -2Z" />
          <path className="brawl-leaf" d="M50 24 q16 -12 20 2 q-14 8 -20 -2Z" />
          <rect className="brawl-leaf" x="48.5" y="22" width="3" height="12" rx="1.5" />
        </>
      )}
      {kind === "BLOB" && (
        <path className="brawl-body" d="M50 30 q24 0 26 24 q2 24 -26 24 q-28 0 -26 -24 q2 -24 26 -24Z" />
      )}
      {kind === "SPROUT" && <circle className="brawl-body" cx="50" cy="58" r="26" />}
      {kind === "PEBBLE" && (
        <path className="brawl-body" d="M50 30 q22 2 26 20 q4 20 -14 26 q-18 6 -30 -6 q-12 -14 -4 -28 q8 -12 22 -12Z" />
      )}
      {kind === "CLOUD" && (
        <g className="brawl-body">
          <circle cx="34" cy="58" r="18" />
          <circle cx="50" cy="48" r="22" />
          <circle cx="68" cy="58" r="17" />
          <rect x="32" y="56" width="38" height="20" rx="10" />
        </g>
      )}
      {resting && (
        <text className="brawl-zzz" x="76" y="30" aria-hidden="true">z</text>
      )}
      {eyes}
      {mouth}
    </svg>
  );
}

/**
 * The monster and its energy bar. {@code variant}: "host" (the classroom screen and the podium), "lobby" (before the
 * game starts), "mine" (a phone, smaller). {@code lit}: show the energy the last question took off as fresh.
 */
export function MonsterBrawl({ brawl, band, variant = "host", lit = false }: {
  brawl: BrawlState;
  band: Band;
  variant?: "host" | "lobby" | "mine";
  lit?: boolean;
}) {
  const say = useSay();
  const left = energyPercent(brawl);
  return (
    <div className={"brawl brawl-" + variant} data-band={band} data-monster={brawl.monster}
         style={{ "--left": left + "%" } as CSSProperties}>
      <figure className={"brawl-fig" + (brawl.beaten ? " is-beaten" : "") + (lit && brawl.hit > 0 ? " is-hit" : "")}
              aria-label={say("{monster}, {energy} energy left", { monster: say.known(brawl.monsterLabel), energy: energyText(brawl) })}>
        <Face kind={brawl.monster} resting={brawl.beaten} />
        <figcaption className="brawl-cap">
          <span className="brawl-name">{say.known(brawl.monsterLabel)}</span>
          {lit && brawl.scored && brawl.hit > 0 && <b className="brawl-hit">−{brawl.hit}</b>}
        </figcaption>
      </figure>
      <EnergyBar brawl={brawl} />
    </div>
  );
}

/** The monster's energy, as a bar and in words. Also the thin rail the question screen shows. */
export function EnergyBar({ brawl }: { brawl: BrawlState }) {
  const say = useSay();
  return (
    <div className="brawl-rail" style={{ "--left": energyPercent(brawl) + "%" } as CSSProperties}>
      <span className="brawl-rail-label">{say("{monsterLabel}'s energy", { monsterLabel: say.known(brawl.monsterLabel) })}</span>
      <div className="brawl-rail-bar" role="progressbar" aria-label={say("{monsterLabel}'s energy", { monsterLabel: say.known(brawl.monsterLabel) })} aria-valuemin={0}
           aria-valuemax={brawl.energy} aria-valuenow={brawl.left} aria-valuetext={say("{energy} energy left", { energy: energyText(brawl) })}>
        <span style={{ width: energyPercent(brawl) + "%" }} />
      </div>
      <b className="brawl-rail-n">{energyText(brawl)}</b>
    </div>
  );
}
