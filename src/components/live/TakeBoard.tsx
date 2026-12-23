import type { Band } from "../../lib/gameLook";
import { useSay } from "@/lib/say";
import { amount, type ClassTake, classFacts, takeGameLabel } from "../../lib/take";

/*
 * The classroom screen of a collect-and-take game (consent-gated-games-plan.md C3): what the class holds between them,
 * how many picks are in, and what the round's takes moved. Numbers only.
 *
 * It is a class's screen, so it is the one that must never show whose take it was or whom it reached. The server's
 * `take` field for this screen holds no player at all, and neither does anything drawn here: three labelled figures and
 * a picture of the thing the class is collecting. The leaderboard below it is the ordinary one.
 */

/** What the class is collecting, as one flat cartoon: a chest, a code pad, a gem. Decoration only. */
function Emblem({ game }: { game: ClassTake["game"] }) {
  return (
    <svg className="take-emblem" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {game === "CHEST_QUEST" && (
        <>
          <path className="take-lid" d="M18 48 q0 -24 32 -24 q32 0 32 24Z" />
          <rect className="take-box" x="18" y="48" width="64" height="34" rx="5" />
          <rect className="take-band" x="18" y="58" width="64" height="6" />
          <rect className="take-clasp" x="44" y="52" width="12" height="16" rx="3" />
        </>
      )}
      {game === "CODE_BREAKER" && (
        <>
          <rect className="take-box" x="14" y="26" width="72" height="48" rx="10" />
          {[0, 1, 2].map((i) => <rect key={i} className="take-shine" x={22 + i * 20} y="38" width="16" height="24" rx="4" />)}
        </>
      )}
      {game === "GEM_RUSH" && (
        <>
          <path className="take-box" d="M30 26 h40 l14 18 l-34 38 l-34 -38Z" />
          <path className="take-shine" d="M30 26 h40 l-20 18Z" />
        </>
      )}
    </svg>
  );
}

/**
 * The class's board. {@code variant}: "host" (after a question and on the podium) or "lobby" (before the game starts,
 * when there is nothing to count yet).
 */
export function TakeBoard({ take, band, variant = "host" }: {
  take: ClassTake;
  band: Band;
  variant?: "host" | "lobby" | "final";
}) {
  const say = useSay();
  const facts = variant === "host" ? classFacts(take) : classFacts(take).slice(0, 1);
  return (
    <div className={"take-board take-board-" + variant} data-band={band} data-game={take.game}>
      <Emblem game={take.game} />
      <dl className="take-facts" aria-label={say("{game}, the class's numbers", { game: say.known(takeGameLabel(take.game)) })}>
        {facts.map((f) => (
          <div key={f.label} className="take-fact">
            <dt>{say.known(f.label)}</dt>
            <dd>{say.known(f.value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** A thin line for the question screen: what the class holds, so the game is on screen while a question is open. */
export function TakeRail({ take }: { take: ClassTake }) {
  const say = useSay();
  return (
    <div className="take-rail">
      <span className="take-rail-label">{say("The class holds")}</span>
      <b className="take-rail-n">{amount(take.total, take.unit, say)}</b>
    </div>
  );
}
