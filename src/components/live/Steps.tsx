import type { CSSProperties } from "react";
import { type BuildState, type BuildTeam, STEPS, STEP_THEMES, type StepTheme, stepsDone, stepTeamText, stepText } from "../../lib/build";
import { useSay } from "@/lib/say";

/*
 * Reef, Orbit, Dive, Pyramid, Treasure, Map and Marbles (gap 67): seven themes of Build Together drawn as ten steps that
 * fill as the class answers. Each step is labelled "done" or "not yet", so colour is never the only cue; the shape of
 * a step comes from the theme (game-looks.css), and every colour is the team's or a theme variable.
 */
export function Steps({ theme, build, variant = "host", team }: { theme: StepTheme; build: BuildState; variant?: "host" | "lobby" | "mine"; team?: number }) {
  const say = useSay();
  const done = stepsDone(build);
  const look = STEP_THEMES[theme];
  const teams: BuildTeam[] = variant === "mine" ? build.teams.filter((t) => t.team === team) : build.teams;
  return (
    <div className={"steps steps-" + variant + (build.reached ? " is-done" : "")} data-steps={theme}>
      <p className="steps-text" role="status">{stepText(theme, build, say)}</p>
      <ol className="steps-row" aria-label={say("{picture}, {n} of {total} {steps} done", { picture: say.known(look.picture), n: done, total: STEPS, steps: say.known(look.step[1]) })}>
        {Array.from({ length: STEPS }, (_, i) => (
          <li key={i} className={"step" + (i < done ? " is-done" : "")} style={{ "--k": i } as CSSProperties}>
            <span className="sr-only">{i < done ? say("Done") : say("Not yet")}</span>
          </li>
        ))}
      </ol>
      {variant !== "lobby" && (
        <ul className="steps-teams">
          {teams.map((t) => (
            <li key={t.team}><span className={"team-badge team-" + t.team}>{t.name}</span> {stepTeamText(theme, t, say)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
