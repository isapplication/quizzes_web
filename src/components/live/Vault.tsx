import { pageTag } from "@/lib/pageTag";
import type { CSSProperties } from "react";
import { buildingLabel, type BuildState, type BuildTeam, VAULT_LOCKS, vaultLocksOpen, vaultText } from "../../lib/build";
import { useSay } from "@/lib/say";

/*
 * Co-op escape (gap 45): Build Together's Vault theme. The class has one goal, so there is one vault with ten locks. Every
 * right answer, from any team, opens locks together; teams show only what they added, so nobody is ranked. A lock is a
 * labelled figure ("open" or "locked"), so colour is never the only cue.
 */
export function Vault({ build, variant = "host", team }: { build: BuildState; variant?: "host" | "lobby" | "mine"; team?: number }) {
  const say = useSay();
  const open = vaultLocksOpen(build);
  const teams: BuildTeam[] = variant === "mine" ? build.teams.filter((t) => t.team === team) : build.teams;
  return (
    <div className={"vault vault-" + variant + (build.reached ? " is-open" : "")}>
      <p className="vault-text" role="status">{vaultText(build, say)}</p>
      <ol className="vault-locks" aria-label={say("Vault locks, {n} of {total} open", { n: open, total: VAULT_LOCKS })}>
        {Array.from({ length: VAULT_LOCKS }, (_, i) => (
          <li key={i} className={"vault-lock" + (i < open ? " is-open" : "")} style={{ "--k": i } as CSSProperties}>
            <span aria-hidden="true">{i < open ? "🔓" : "🔒"}</span>
            <span className="sr-only">{i < open ? say("Open") : say("Locked")}</span>
          </li>
        ))}
      </ol>
      {variant !== "lobby" && (
        <ul className="vault-keys">
          {teams.map((t) => (
            <li key={t.team} className={"team-" + t.team}>
              <span className={"team-badge team-" + t.team}>{t.name}</span> <span aria-label={buildingLabel(t, say)}>{say("{n} keys", { n: t.total.toLocaleString(pageTag()) })}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
