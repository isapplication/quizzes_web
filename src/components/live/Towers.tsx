import { pageTag } from "@/lib/pageTag";
import type { CSSProperties } from "react";
import { type BuildState, type BuildTeam, WALL_TOWERS, towerText, towersUp } from "../../lib/build";
import { useSay } from "@/lib/say";

/*
 * Tower defence (gap 48): Build Together's Tower theme. The class raises one wall of ten towers together; every right
 * answer, from any team, raises the wall, and each team shows the stones it added. Wrong answers never lower the wall.
 * Every tower is labelled "up" or "not yet", so colour is never the only cue.
 */
export function Towers({ build, variant = "host", team }: { build: BuildState; variant?: "host" | "lobby" | "mine"; team?: number }) {
  const say = useSay();
  const up = towersUp(build);
  const teams: BuildTeam[] = variant === "mine" ? build.teams.filter((t) => t.team === team) : build.teams;
  return (
    <div className={"towers towers-" + variant + (build.reached ? " is-safe" : "")}>
      <p className="towers-text" role="status">{towerText(build, say)}</p>
      <ol className="towers-wall" aria-label={say("Wall, {n} of {total} towers up", { n: up, total: WALL_TOWERS })}>
        {Array.from({ length: WALL_TOWERS }, (_, i) => (
          <li key={i} className={"tower" + (i < up ? " is-up" : "")} style={{ "--k": i } as CSSProperties}>
            <span className="sr-only">{i < up ? say("Tower up") : say("Not yet")}</span>
          </li>
        ))}
      </ol>
      {variant !== "lobby" && (
        <ul className="towers-teams">
          {teams.map((t) => (
            <li key={t.team}><span className={"team-badge team-" + t.team}>{t.name}</span> {t.total.toLocaleString(pageTag())} {say.known(t.total === 1 ? "stone" : "stones")}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
