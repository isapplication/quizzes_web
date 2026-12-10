import type { CSSProperties } from "react";
import { type BuildState, type BuildTeam, WALL_TOWERS, towerText, towersUp } from "../../lib/build";

/*
 * Tower defence (gap 48): Build Together's Tower theme. The class raises one wall of ten towers together; every right
 * answer, from any team, raises the wall, and each team shows the stones it added. Wrong answers never lower the wall.
 * Every tower is labelled "up" or "not yet", so colour is never the only cue.
 */
export function Towers({ build, variant = "host", team }: { build: BuildState; variant?: "host" | "lobby" | "mine"; team?: number }) {
  const up = towersUp(build);
  const teams: BuildTeam[] = variant === "mine" ? build.teams.filter((t) => t.team === team) : build.teams;
  return (
    <div className={"towers towers-" + variant + (build.reached ? " is-safe" : "")}>
      <p className="towers-text" role="status">{towerText(build)}</p>
      <ol className="towers-wall" aria-label={`Wall, ${up} of ${WALL_TOWERS} towers up`}>
        {Array.from({ length: WALL_TOWERS }, (_, i) => (
          <li key={i} className={"tower" + (i < up ? " is-up" : "")} style={{ "--k": i } as CSSProperties}>
            <span className="sr-only">{i < up ? "Tower up" : "Not yet"}</span>
          </li>
        ))}
      </ol>
      {variant !== "lobby" && (
        <ul className="towers-teams">
          {teams.map((t) => (
            <li key={t.team}><span className={"team-badge team-" + t.team}>{t.name}</span> {t.total.toLocaleString()} {t.total === 1 ? "stone" : "stones"}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
