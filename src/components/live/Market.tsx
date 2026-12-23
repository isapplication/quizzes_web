import type { CSSProperties } from "react";
import { type BuildState, type BuildTeam, progressText, stallLabel, stallSize } from "../../lib/build";
import { useSay } from "@/lib/say";

/*
 * Build and invest (gap 47): Build Together's Market theme. Every right answer earns a team coins; coins grow the team's
 * stall (table, cart, stall, shop). The class goal is the whole market's worth. Each stall is labelled in words.
 */
export function Market({ build, variant = "host", team }: { build: BuildState; variant?: "host" | "lobby" | "mine"; team?: number }) {
  const say = useSay();
  const teams: BuildTeam[] = variant === "mine" ? build.teams.filter((t) => t.team === team) : build.teams;
  return (
    <div className={"market market-" + variant + (build.reached ? " is-thriving" : "")}>
      <p className="market-text" role="status">
        {build.reached ? say("The market is thriving: the class reached its goal!") : say("Market worth: {progress} coins", { progress: progressText(build) })}
      </p>
      <ul className="market-stalls">
        {teams.map((t) => (
          <li key={t.team} className={"market-stall team-" + t.team} data-size={stallSize(t.total)} style={{ "--size": stallSize(t.total) } as CSSProperties}>
            <span className="market-awning" aria-hidden="true" />
            <span className={"team-badge team-" + t.team}>{t.name}</span>
            <span>{stallLabel(t, say)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
