import { useId } from "react";
import type { Band } from "../../lib/gameLook";
import { useSay } from "@/lib/say";
import {
  type ClassHunt, digHint, digsText, fossils, HUNT_LABEL, type HuntReveal, revealLines, revealWaitNote, siteFacts,
} from "../../lib/hunt";

/*
 * The classroom screen of Fossil Hunt (consent-gated-games-plan.md C4.3): the dig site, and the round's reveal.
 *
 * It is a class's screen, so it is the one that must never say which student is which dinosaur, who guessed, or whom a
 * guess named. The server's `hunt` field for this screen holds dinosaur names and numbers and no player at all, and
 * neither does anything drawn here. The only place a student's name appears in this game is the ordinary leaderboard,
 * which the host screen draws below this panel once a round has been revealed.
 *
 * The site is a list, not a picture: each dinosaur's name with its digs and its pile in words, in the order the server
 * sent them. Nothing marks a pile as "too big": reading the clue is the class's job, and the screen never points.
 */

/** A round's reveal for the class: the Trickster's dinosaur, how many guesses found it, and what became of its paint. */
export function HuntRevealPanel({ reveal }: { reveal: HuntReveal }) {
  const say = useSay();
  const [title, ...lines] = revealLines(reveal, say);
  return (
    <div className="hunt-reveal hunt-reveal-class">
      <h2 className="hunt-reveal-title"><span aria-hidden="true">🦕 </span>{say.known(title)}</h2>
      {lines.map((line, i) => <p key={i} className="hunt-reveal-line">{say.known(line)}</p>)}
    </div>
  );
}

/**
 * The class's panel. {@code variant}: "host" (after a question: the facts, the reveal once it has come, and the dig
 * site), "lobby" (before the game: nothing to count yet) or "final" (the podium: what the class holds, and the last
 * round's reveal when the game ended on one).
 */
export function HuntSite({ hunt, band, variant = "host" }: {
  hunt: ClassHunt;
  band: Band;
  variant?: "host" | "lobby" | "final";
}) {
  const say = useSay();
  const titleId = useId();
  const facts = variant === "host" ? siteFacts(hunt) : siteFacts(hunt).slice(0, 1);
  const reveal = variant !== "lobby" && hunt.revealed ? hunt.reveal : null;
  const wait = variant === "host" ? revealWaitNote(hunt) : null;
  const tricksters = new Set(reveal ? reveal.tricksters.map((t) => t.key) : []);
  return (
    <div className={"hunt-site hunt-site-" + variant} data-band={band}>
      <div className="hunt-site-top">
        <span className="hunt-emblem" aria-hidden="true">🦴</span>
        <dl className="hunt-facts" aria-label={say("{hunt_label}, the class's numbers", { hunt_label: say.known(HUNT_LABEL) })}>
          {facts.map((f) => (
            <div key={f.label} className="hunt-fact">
              <dt>{say.known(f.label)}</dt>
              <dd>{say.known(f.value)}</dd>
            </div>
          ))}
        </dl>
      </div>
      {reveal && <HuntRevealPanel reveal={reveal} />}
      {wait && <p className="hunt-wait">{say.known(wait)}</p>}
      {variant === "host" && (
        <section className="hunt-dig" aria-labelledby={titleId}>
          <h2 id={titleId} className="hunt-dig-title">{say("The dig site")}</h2>
          <p className="hunt-hint">{digHint(say)}</p>
          {hunt.site.length === 0 ? (
            <p className="hunt-hint">{say("The dig site fills in when the round's first picks are in.")}</p>
          ) : (
            <ul className="hunt-dig-list">
              {hunt.site.map((r) => (
                <li key={r.key} className="hunt-dig-row">
                  <span className="hunt-dino-name">{r.name}</span>
                  {tricksters.has(r.key) && <span className="hunt-tag">{say("Trickster")}</span>}
                  <span className="hunt-dino-nums">{digsText(r.digs, say)}</span>
                  <span className="hunt-dino-pile">{fossils(r.pile, say)}</span>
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
export function HuntRail({ hunt }: { hunt: ClassHunt }) {
  const say = useSay();
  return (
    <div className="hunt-rail">
      <span className="hunt-rail-label">{say("The class holds")}</span>
      <b className="hunt-rail-n">{fossils(hunt.total, say)}</b>
    </div>
  );
}
