import { pageTag } from "@/lib/pageTag";
import type { CSSProperties, ReactNode } from "react";
import type { Band } from "../../lib/gameLook";
import { useSay } from "@/lib/say";
import { lampUnits, type TagState, type TagTeam, tagPercent, tagTeamLabel, targets } from "../../lib/combat";

/*
 * Laser Tag's screen (consent-gated-games-plan.md C2): each team lights targets on its own board, and the class watches
 * the boards fill. Nobody is tagged, nobody is out, and no message names a player — a team's right answers light its
 * targets and a wrong one lights none, so a student is never held up to the class as the one who missed.
 *
 * Every board is a figure captioned with its team name and target count, so colour is never the only cue. Targets lit
 * by the question that just closed glow where motion is welcome; with reduced motion they simply appear.
 */

/** One team's board: the targets it has lit, newest last. */
function Board({ team, all, order, lit }: {
  team: TagTeam;
  all: TagState;
  /** The board's place in the row: new targets light one team after another. */
  order: number;
  lit: boolean;
}) {
  const { old, fresh } = lampUnits(team, all);
  return (
    <div className="tag-board" aria-hidden="true"
         style={{ "--h": tagPercent(team, all) + "%", "--t": order } as CSSProperties}>
      <div className="tag-lamps">
        {Array.from({ length: old }, (_, i) => <i key={"o" + i} className="tag-lamp" />)}
        {Array.from({ length: fresh }, (_, i) => (
          <i key={"n" + i} className={"tag-lamp is-on" + (lit ? " is-new" : "")} style={{ "--k": i } as CSSProperties} />
        ))}
        {old + fresh === 0 && <i className="tag-lamp is-empty" />}
      </div>
    </div>
  );
}

/**
 * The target boards. {@code variant}: "host" (the classroom screen and the podium), "lobby" (empty boards as teams
 * fill), "mine" (a phone: only {@code team}'s board). {@code lit}: show the targets the last question lit as new.
 */
export function LaserTag({ tag, band, variant = "host", team, lit = false, caption }: {
  tag: TagState;
  band: Band;
  variant?: "host" | "lobby" | "mine";
  team?: number;
  lit?: boolean;
  /** Extra words under each board (the podium's line). */
  caption?: (t: TagTeam) => ReactNode;
}) {
  const say = useSay();
  const teams = variant === "mine" ? tag.teams.filter((t) => t.team === team) : tag.teams;
  return (
    <div className={"tag tag-" + variant} data-band={band} style={{ "--teams": Math.max(1, teams.length) } as CSSProperties}>
      <ol className="tag-row" aria-label={say("Team target boards")}>
        {teams.map((t, i) => (
          <li key={t.team} className={"tag-slot team-" + t.team}>
            <figure className="tag-fig" aria-label={tagTeamLabel(t, say)}>
              <Board team={t} all={tag} order={i} lit={lit} />
              <figcaption className="tag-cap">
                <span className={"team-badge team-" + t.team}>{t.name}</span>
                {lit && tag.scored && t.lit > 0 && <b className="tag-added">+{t.lit}</b>}
                <span className="tag-total">{targets(t.total, say)}</span>
                {caption?.(t)}
              </figcaption>
            </figure>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** A thin rail of this team's targets against the leading team's (the question screen). */
export function TagRail({ tag, team }: { tag: TagState; team: number }) {
  const say = useSay();
  const mine = tag.teams.find((t) => t.team === team) ?? tag.teams[0];
  if (!mine) return null;
  return (
    <div className="tag-rail">
      <span className="tag-rail-label">{mine.name}</span>
      <div className="tag-rail-bar" role="progressbar" aria-label={say("{name}'s targets", { name: mine.name })} aria-valuemin={0}
           aria-valuemax={Math.max(1, ...tag.teams.map((t) => t.total))} aria-valuenow={mine.total}
           aria-valuetext={tagTeamLabel(mine, say)}>
        <span style={{ width: tagPercent(mine, tag) + "%" }} />
      </div>
      <b className="tag-rail-n">{mine.total.toLocaleString(pageTag())}</b>
    </div>
  );
}
