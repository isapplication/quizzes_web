import { useEffect, useRef } from "react";
import type { Band } from "../../lib/gameLook";
import {
  ackText, cardAbout, cardLine, digHint, guessesLine, guessPrompt, guessTargets, type HuntAck, huntOptions, huntPrompt,
  type HuntReveal, noCardNote, ownHolding, ownOutcome, paintedLine, type PlayerHunt, revealTitle, siteRowText, standingGuess,
  tricksterOutcome, waitingNote, YOU_ARE,
} from "../../lib/hunt";
import { useSay } from "@/lib/say";

/*
 * A student's own screen in Fossil Hunt (consent-gated-games-plan.md C4): the dinosaur name and the card the game dealt
 * them for this round, the pick after a fully right answer, and how the round came out for them at the reveal.
 *
 * This is the one place in the product where a student guesses at a hidden card, so it is worth saying what it does
 * not do. It never offers a classmate to choose: the list is dinosaur names, which the game hands out afresh each
 * round, and the device is never told which student is which. It never says who guessed what. The Trickster is a card
 * the game dealt ("You hold the Trickster card this round"), never a word about the child. And nothing here can lose
 * a student what they hold: a wrong guess is "not this time".
 *
 * Every choice is a real button, in reading order, named in words; the pictures are decoration (aria-hidden) and
 * colour is never the only cue. What happened is said in an aria-live region that is on the page before it changes.
 */

/** The choice pressed and not answered yet: 0 or 1, and the dinosaur a guess named. */
export interface HuntSent {
  choice: number;
  target: string | null;
}

/** The reveal, for the one student this device belongs to. */
function OwnRevealCard({ reveal }: { reveal: HuntReveal }) {
  const say = useSay();
  const several = reveal.tricksters.length > 1;
  const mine = ownOutcome(reveal, say);
  const holding = ownHolding(reveal, say);
  return (
    <div className="hunt-reveal">
      <h2 className="hunt-pick-title">{say("The reveal")}</h2>
      <p className="hunt-reveal-title">{revealTitle(reveal, say)}</p>
      <p className="hunt-reveal-line">{guessesLine(reveal, say)}</p>
      {reveal.tricksters.map((t) => <p key={t.key} className="hunt-reveal-line">{tricksterOutcome(t, several, say)}</p>)}
      {mine && <p className="hunt-gave">{mine}</p>}
      {holding && <p className="hunt-reveal-line">{holding}</p>}
    </div>
  );
}

/**
 * {@code sent}: the choice pressed and not answered yet. {@code ack}: the server's accepted answer for this pick (or
 * for one that opened itself). {@code guessing}: the list of dinosaurs is open. {@code reveal}: the round's reveal,
 * once it has come; it takes the place of the pick.
 */
export function HuntPick({ hunt, band, sent, ack, guessing, reveal, onPick, onGuessing }: {
  /** Null on a device that draws no hunt (another mode, or a plain-look device): nothing is rendered. */
  hunt: PlayerHunt | null;
  band: Band;
  sent: HuntSent | null;
  ack: HuntAck | null;
  guessing: boolean;
  reveal: HuntReveal | null;
  onPick: (choice: number, target?: string) => void;
  onGuessing: (open: boolean) => void;
}) {
  const say = useSay();
  const listTitle = useRef<HTMLHeadingElement>(null);
  const guessButton = useRef<HTMLButtonElement>(null);
  const wasGuessing = useRef(guessing);
  // Opening the list takes the pressed button away, so the keyboard's place moves to the list's heading; going back
  // returns it to the button that opened the list.
  useEffect(() => {
    if (guessing && !wasGuessing.current) listTitle.current?.focus();
    if (!guessing && wasGuessing.current) guessButton.current?.focus();
    wasGuessing.current = guessing;
  }, [guessing]);

  if (!hunt) return null;
  const name = reveal?.own?.name ?? hunt.name;
  const card = reveal?.own?.card ?? hunt.card;
  const waiting = hunt.pick !== null && !ack && !reveal;
  if (!name && !waiting && !ack && !reveal) return null;

  const locked = sent !== null;
  const digger = card === "DIGGER";
  const options = huntOptions(card, say);
  const targets = guessTargets(hunt);
  // After the reveal the round's card is behind them: the reveal says how it came out.
  const role = reveal ? null : cardLine(card, say);
  const about = card === null ? noCardNote(say) : cardAbout(card, say);
  const stands = reveal ? null : standingGuess(hunt.guess, say);
  const painted = reveal ? null : paintedLine(hunt, say);
  const said = ack ? ackText(ack, say) : null;

  return (
    <section className={"hunt-pick" + (ack || reveal ? " is-done" : "")} data-band={band} aria-label="Fossil Hunt">
      {name && (
        <p className="hunt-you">
          <span aria-hidden="true">🦕 </span>{say(YOU_ARE)} <b>{name}</b>
        </p>
      )}
      {role && <p className="hunt-role">{role}</p>}
      {waiting && !guessing && (
        <>
          {about && <p className="hunt-note">{about}</p>}
          <h2 className="hunt-pick-title">{huntPrompt(say)}</h2>
          <div className="hunt-pick-row" role="group" aria-label={huntPrompt(say)}>
            {options.map((o, i) => {
              // A digger's second button opens the list of dinosaurs; everything else is the pick itself.
              const opensList = digger && i === 1;
              return (
                <button key={i} type="button" ref={opensList ? guessButton : undefined}
                        className={"hunt-opt" + (sent?.choice === i ? " is-mine" : "")} disabled={locked}
                        aria-keyshortcuts={String(i + 1)} aria-pressed={opensList ? undefined : sent?.choice === i}
                        onClick={() => (opensList ? onGuessing(true) : onPick(i))}>
                  <span className="hunt-opt-art" aria-hidden="true">{i === 0 ? "🦴" : digger ? "🔎" : "🎨"}</span>
                  <span className="hunt-opt-label">{o.label}</span>
                  <span className="hunt-opt-text">{o.text}</span>
                  {sent?.choice === i && <span className="hunt-opt-mine">{say("Your pick")}</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
      {waiting && guessing && (
        <div className="hunt-guess">
          <h2 className="hunt-pick-title" ref={listTitle} tabIndex={-1}>{guessPrompt(say)}</h2>
          <p className="hunt-note">{digHint(say)}</p>
          {targets.length === 0 ? (
            <p className="hunt-note">{say("There is no other dinosaur on the dig site yet. Go back and dig.")}</p>
          ) : (
            <ul className="hunt-guess-list">
              {targets.map((r) => (
                <li key={r.key}>
                  <button type="button" className={"hunt-dino" + (sent?.target === r.key ? " is-mine" : "")} disabled={locked}
                          aria-pressed={sent?.target === r.key} onClick={() => onPick(1, r.key)}>
                    <span className="hunt-dino-name">{r.name}</span>
                    <span className="hunt-dino-nums">{siteRowText(r, say)}</span>
                    {sent?.target === r.key && <span className="hunt-opt-mine">{say("Your guess")}</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="hunt-back" disabled={locked} onClick={() => onGuessing(false)}>{say("Back to dig or guess")}</button>
        </div>
      )}
      <div className="hunt-live" aria-live="polite">
        {locked && !ack && !reveal && <p className="hunt-note">{say("One moment…")}</p>}
        {said && !reveal && <p className="hunt-gave">{said}</p>}
        {reveal && <OwnRevealCard reveal={reveal} />}
      </div>
      {stands && <p className="hunt-note">{stands}</p>}
      {painted && <p className="hunt-note">{painted}</p>}
      {waiting && !locked && <p className="hunt-note">{waitingNote(say)}</p>}
    </section>
  );
}
