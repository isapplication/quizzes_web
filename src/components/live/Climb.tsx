import type { CSSProperties } from "react";
import { type BuildState, type BuildTeam, climbLabel, climbPercent, progressText } from "../../lib/build";
import { useSay } from "@/lib/say";

/*
 * Team climb (gap 46): Build Together's Climb theme. Each team has a trail up the same mountain; a marker rises with the
 * team's blocks, and the summit is the class goal. Every trail is labelled with its team name and a percentage, so colour and
 * height are never the only cue.
 */
export function Climb({ build, variant = "host", team }: { build: BuildState; variant?: "host" | "lobby" | "mine"; team?: number }) {
  const say = useSay();
  const teams: BuildTeam[] = variant === "mine" ? build.teams.filter((t) => t.team === team) : build.teams;
  return (
    <div className={"climb climb-" + variant + (build.reached ? " is-summit" : "")}>
      <p className="climb-text" role="status">
        {build.reached ? say("The class reached the summit!") : say("Class climb: {progress} blocks", { progress: progressText(build) })}
      </p>
      <ol className="climb-trails" aria-label={say("Team trails up the mountain")}>
        {teams.map((t) => (
          <li key={t.team} className={"climb-trail team-" + t.team} style={{ "--up": climbPercent(t.total, build) + "%" } as CSSProperties}>
            <span className="climb-track" aria-hidden="true"><i className="climb-marker" /></span>
            <span className={"team-badge team-" + t.team}>{t.name}</span>
            <span className="climb-pct">{climbLabel(t, build, say)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
