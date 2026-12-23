import { useId } from "react";
import type { Band } from "../../lib/gameLook";
import { useSay } from "@/lib/say";
import {
  type ClassCrew, type ClassCrewReveal, classRevealLines, crewFacts, CREW_LABEL, crewTitle, revealWaitNote, trust,
} from "../../lib/crew";

/*
 * The classroom screen of Trust No One (consent-gated-games-plan.md C6.6): each crew's aliases, and after the round the
 * reveal's summary.
 *
 * It is a class's screen, so it is the one that must never say which student is which alias, who sent a hint, who
 * voted or whom a vote named. The server's `crew` field for this screen holds aliases and numbers and no player at
 * all, and neither does anything drawn here: the component takes no student names and no hints. Aliases are the game's
 * own names for the round, so "Hide names" has nothing here to hide; the ordinary leaderboard the host screen draws
 * beside it is where names are, and it already follows that switch.
 */

/** A round's reveal for the class: each crew's Decoy alias and how many votes found it. */
export function CrewRevealPanel({ reveal }: { reveal: ClassCrewReveal }) {
  const say = useSay();
  const lines = classRevealLines(reveal, say);
  const total = lines[lines.length - 1];
  return (
    <div className="hunt-reveal hunt-reveal-class">
      <h2 className="hunt-reveal-title"><span aria-hidden="true">🎭 </span>{say("The Decoy cards, revealed")}</h2>
      <ul className="crew-reveal-list">
        {lines.slice(0, -1).map((line, i) => <li key={i} className="hunt-reveal-line">{say.known(line)}</li>)}
      </ul>
      <p className="hunt-reveal-line">{total}</p>
    </div>
  );
}

/**
 * The class's panel. {@code variant}: "host" (after a question: the facts, the reveal once it has come, and each
 * crew's aliases), "lobby" (before the game: nothing to count yet) or "final" (the podium: what the class holds, and the
 * last round's reveal when the game ended on one).
 */
export function CrewSite({ crew, band, variant = "host" }: {
  crew: ClassCrew;
  band: Band;
  variant?: "host" | "lobby" | "final";
}) {
  const say = useSay();
  const titleId = useId();
  const facts = variant === "host" ? crewFacts(crew) : crewFacts(crew).slice(0, 1);
  const reveal = variant !== "lobby" && crew.revealed ? crew.reveal : null;
  const wait = variant === "host" ? revealWaitNote(crew) : null;
  return (
    <div className={"hunt-site crew-site crew-site-" + variant} data-band={band}>
      <div className="hunt-site-top">
        <span className="hunt-emblem" aria-hidden="true">🎭</span>
        <dl className="hunt-facts" aria-label={say("{crew_label}, the class's numbers", { crew_label: say.known(CREW_LABEL) })}>
          {facts.map((f) => (
            <div key={f.label} className="hunt-fact">
              <dt>{say.known(f.label)}</dt>
              <dd>{say.known(f.value)}</dd>
            </div>
          ))}
        </dl>
      </div>
      {reveal && <CrewRevealPanel reveal={reveal} />}
      {wait && <p className="hunt-wait">{say.known(wait)}</p>}
      {variant === "host" && (
        <section className="hunt-dig" aria-labelledby={titleId}>
          <h2 id={titleId} className="hunt-dig-title crew-title">{say("The crews")}</h2>
          {crew.crews.length === 0 ? (
            <p className="hunt-hint">{say("The crews are dealt when a round starts.")}</p>
          ) : (
            <ul className="crew-grid">
              {crew.crews.map((c) => (
                <li key={c.crew} className="crew-card">
                  <h3 className="crew-card-title">{crewTitle(c.crew, say)}</h3>
                  <ul className="crew-card-list">
                    {c.aliases.map((a) => <li key={a.key} className="hunt-dino-name">{a.name}</li>)}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

/** A thin line for the question screen: what the class holds, so the game is on screen while a question is open. */
export function CrewRail({ crew }: { crew: ClassCrew }) {
  const say = useSay();
  return (
    <div className="hunt-rail">
      <span className="hunt-rail-label">{say("The class holds")}</span>
      <b className="hunt-rail-n">{trust(crew.total, say)}</b>
    </div>
  );
}
