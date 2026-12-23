import type { CSSProperties, ReactNode } from "react";
import type { Band } from "../../lib/gameLook";
import { Climb } from "./Climb";
import { Market } from "./Market";
import { Steps } from "./Steps";
import { Towers } from "./Towers";
import { Vault } from "./Vault";
import {
  blockUnits, buildingLabel, type BuildState, blocks, type BuildTeam, goalLinePercent, heightPercent, isStepTheme, progressText,
} from "../../lib/build";
import { useSay } from "@/lib/say";

/*
 * Build Together's first theme, Skyline (build-together-plan.md B9–B11): one building per team against the class goal
 * line. The engine is the same in every grade family; only the drawing changes:
 *   k2   toy blocks with a flag on top,
 *   e35  wooden tree-house rooms under a roof, on a trunk,
 *   m68  glowing space-station modules with an antenna,
 *   h912 a clean architectural skyline with a spire.
 * Buildings are the team's colour (.team-1 to .team-6, from the school's Brand); the grade accents (--g*) decorate
 * the sky and ground only. Every building is a figure captioned with its team name and block count, so colour is
 * never the only cue. New blocks drop in one team after another where motion is welcome; with reduced motion they
 * fade in and nothing moves (game-looks.css).
 */

/** The decorative top of a building in each family, in the team's colour (currentColor). */
function Cap({ band }: { band: Band }): ReactNode {
  switch (band) {
    case "k2":
      return (
        <svg className="sky-cap" viewBox="0 0 40 24" aria-hidden="true" focusable="false">
          <rect x="19" y="2" width="2.4" height="22" rx="1.2" />
          <path d="M21.4 3 L34 7.5 L21.4 12Z" />
        </svg>
      );
    case "e35":
      return (
        <svg className="sky-cap" viewBox="0 0 40 16" aria-hidden="true" focusable="false">
          <path d="M-2 16 L20 1 L42 16Z" />
        </svg>
      );
    case "m68":
      return (
        <svg className="sky-cap" viewBox="0 0 40 22" aria-hidden="true" focusable="false">
          <rect x="19" y="8" width="2" height="14" />
          <path d="M11 9 Q20 0 29 9Z" />
          <circle cx="20" cy="4" r="2.2" />
        </svg>
      );
    default:
      return (
        <svg className="sky-cap" viewBox="0 0 40 20" aria-hidden="true" focusable="false">
          <path d="M18.5 20 V7 L20 0 L21.5 7 V20Z" />
        </svg>
      );
  }
}

/** One team's building: its standing blocks, then the ones just added (lit), bottom up, under its cap. */
function Building({ team, build, band, order, lit }: {
  team: BuildTeam;
  build: BuildState;
  band: Band;
  /** The building's place in the row: new blocks drop in one team after another. */
  order: number;
  /** Light the blocks just added (the player's own building, and every building on the build step). */
  lit: boolean;
}) {
  const { old, fresh } = blockUnits(team, build);
  const empty = team.total === 0;
  return (
    <div className={"sky-bldg" + (empty ? " is-empty" : "")} aria-hidden="true"
         style={{ "--h": heightPercent(team.total, build) + "%", "--t": order } as CSSProperties}>
      {!empty && <Cap band={band} />}
      <div className="sky-blocks">
        {Array.from({ length: old }, (_, i) => <i key={"o" + i} className="sky-block" />)}
        {Array.from({ length: fresh }, (_, i) => (
          <i key={"n" + i} className={"sky-block" + (lit ? " is-new" : "")} style={{ "--k": i } as CSSProperties} />
        ))}
      </div>
    </div>
  );
}

/**
 * The skyline. {@code variant}: "host" (the classroom screen's build step and podium), "lobby" (empty plots and a faint
 * goal line), "mine" (a phone: only {@code team}'s building, at most 40% of the screen's height). {@code lit}: show the
 * blocks the last question added as new.
 */
export function Skyline({ build, band, variant = "host", team, lit = false, caption }: {
  build: BuildState;
  band: Band;
  variant?: "host" | "lobby" | "mine";
  team?: number;
  lit?: boolean;
  /** Extra words under each building (the podium's badge). */
  caption?: (t: BuildTeam) => ReactNode;
}) {
  const say = useSay();
  if (build.theme === "VAULT") return <Vault build={build} variant={variant} team={team} />;
  if (build.theme === "CLIMB") return <Climb build={build} variant={variant} team={team} />;
  if (build.theme === "MARKET") return <Market build={build} variant={variant} team={team} />;
  if (build.theme === "TOWER") return <Towers build={build} variant={variant} team={team} />;
  if (isStepTheme(build.theme)) return <Steps theme={build.theme} build={build} variant={variant} team={team} />;
  const teams = variant === "mine" ? build.teams.filter((t) => t.team === team) : build.teams;
  const goalText = say("Class goal: {progress} blocks", { progress: progressText(build) });
  return (
    <div className={"sky sky-" + variant} data-band={band}
         style={{ "--goal": goalLinePercent(build) + "%", "--teams": Math.max(1, teams.length) } as CSSProperties}>
      <div className="sky-air">
        <div className="sky-goal" aria-hidden="true">
          <span className="sky-goal-label">{say("Goal line")}</span>
        </div>
        <ol className="sky-row" aria-label={say("Team buildings.") + " " + goalText}>
          {teams.map((t, i) => (
            <li key={t.team} className={"sky-plot team-" + t.team}>
              <figure className="sky-fig" aria-label={buildingLabel(t, say)}>
                <Building team={t} build={build} band={band} order={i} lit={lit} />
                <figcaption className="sky-cap-text">
                  <span className={"team-badge team-" + t.team}>{t.name}</span>
                  {lit && build.scored && <b className="sky-added">+{t.added}</b>}
                  <span className="sky-total">{blocks(t.total, say)}</span>
                  {caption?.(t)}
                </figcaption>
              </figure>
            </li>
          ))}
        </ol>
      </div>
      {variant === "mine" && <p className="sky-mine-goal">{say.known(goalText)}</p>}
    </div>
  );
}

/** A thin rail of the class total against the goal (the question screen, plan section 3). */
export function BuildRail({ build }: { build: BuildState }) {
  const say = useSay();
  const share = build.goal > 0 ? Math.min(100, (build.classTotal / build.goal) * 100) : 0;
  return (
    <div className="sky-rail">
      <span className="sky-rail-label">{say("Class blocks")}</span>
      <div className="sky-rail-bar" role="progressbar" aria-label={say("Class blocks towards the goal")} aria-valuemin={0}
           aria-valuemax={build.goal} aria-valuenow={build.classTotal} aria-valuetext={say("{progress} blocks", { progress: progressText(build) })}>
        <span style={{ width: share + "%" }} />
      </div>
      <b className="sky-rail-n">{progressText(build)}</b>
    </div>
  );
}
