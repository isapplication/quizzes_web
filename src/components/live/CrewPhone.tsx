import type { Band } from "../../lib/gameLook";
import {
  type Alias, type CrewHint, type CrewReveal, cardAbout, cardLine, CREW_HEADING, crewMember, HINTS_HEADING, hintLine, hintNote,
  hintSentLine, noAliasNote, noTargetsNote, ownHolding, ownOutcome, type PlayerCrew, revealTitle, SHARE_HINT, shareHintAbout, SKIP,
  standingVote, voteAbout, votePrompt, voteTargets, votesLine, YOU_ARE,
} from "../../lib/crew";
import { useSay } from "@/lib/say";

/*
 * A student's own screen in Trust No One (consent-gated-games-plan.md C6): the alias and the card the game dealt them
 * for this round, their crew's aliases, the hints crewmates share, the vote at the end of a round, and how the round
 * came out for them at the reveal.
 *
 * This is the one place in the product where a student votes on a hidden card, so it is worth saying what it does not
 * do. A vote is about an alias, which the game hands out afresh each round, and the device is never told which student
 * holds which alias. The vote list never offers the player their own alias. Nothing here says who voted for whom. The
 * Decoy is a card the game dealt ("You hold the Decoy card this round"), never a word about the child, and a wrong vote
 * is "not this time" with nothing lost. A hint is shown as a suggestion and never as the answer.
 *
 * Every choice is a real button named in words; colour is never the only cue. What happened is said in an aria-live
 * region that is on the page before it changes.
 */

/** The vote pressed and not answered yet: the alias's key, or null for a skip. */
export interface CrewVoteSent {
  key: string | null;
}

/**
 * The hints for one question, as "<alias> suggests option N". They are only ever shown under an alias, with the words
 * that say a hint is a suggestion. Nothing is drawn when there are none.
 */
export function CrewHints({ hints, band }: { hints: CrewHint[]; band: Band }) {
  const say = useSay();
  if (hints.length === 0) return null;
  return (
    <section className="crew-hints" data-band={band} aria-label={say(HINTS_HEADING)}>
      <h2 className="crew-hints-title">{say(HINTS_HEADING)}</h2>
      <ul className="crew-hint-list">
        {hints.map((h) => <li key={h.index + ":" + h.key} className="crew-hint">{hintLine(h, say)}</li>)}
      </ul>
      <p className="hunt-note">{hintNote(say)}</p>
    </section>
  );
}

/**
 * The button that shares a player's own hint, once their answer is locked. {@code sent}: the option sent on this
 * question, or null. {@code pending}: pressed and not answered yet. The player chooses nothing: the game picks the
 * option, so there is no option list here.
 */
export function ShareHint({ sent, pending, onShare }: { sent: number | null; pending: boolean; onShare: () => void }) {
  const say = useSay();
  return (
    <section className="crew-share" aria-label={say(SHARE_HINT)}>
      {sent === null ? (
        <>
          <button type="button" className="hunt-opt crew-share-btn" disabled={pending} onClick={onShare}>
            <span className="hunt-opt-label">{say(SHARE_HINT)}</span>
          </button>
          <p className="hunt-note">{shareHintAbout(say)}</p>
        </>
      ) : null}
      <div aria-live="polite">
        {pending && sent === null && <p className="hunt-note">{say("One moment…")}</p>}
        {sent !== null && <p className="hunt-gave">{hintSentLine(sent, say)}</p>}
      </div>
    </section>
  );
}

/** The reveal, for the one student this device belongs to. */
function OwnCrewRevealCard({ reveal }: { reveal: CrewReveal }) {
  const say = useSay();
  const mine = ownOutcome(reveal, say);
  const holding = ownHolding(reveal, say);
  return (
    <div className="hunt-reveal">
      <h2 className="hunt-pick-title">{say("The reveal")}</h2>
      <p className="hunt-reveal-title">{revealTitle(reveal, say)}</p>
      <p className="hunt-reveal-line">{votesLine(reveal, say)}</p>
      {mine && <p className="hunt-gave">{mine}</p>}
      {holding && <p className="hunt-reveal-line">{holding}</p>}
    </div>
  );
}

function CrewList({ crew }: { crew: PlayerCrew }) {
  const say = useSay();
  return (
    <section className="crew-list-wrap" aria-label={say(CREW_HEADING)}>
      <h2 className="hunt-pick-title">{say(CREW_HEADING)}</h2>
      <ul className="crew-list">
        {crew.crew.map((a: Alias) => (
          <li key={a.key} className={"crew-alias" + (a.key === crew.key ? " is-mine" : "")}>{crewMember(a, a.key === crew.key, say)}</li>
        ))}
      </ul>
    </section>
  );
}

/**
 * {@code sent}: the vote pressed and not answered yet. {@code reveal}: the round's reveal, once it has come; it takes
 * the place of the vote. {@code hints}: this question's hints, shown after the close, when the whole crew's list is in.
 */
export function CrewPhone({ crew, band, sent, reveal, hints, onVote }: {
  /** Null on a device that draws no crew (another mode, or a plain-look device): nothing is rendered. */
  crew: PlayerCrew | null;
  band: Band;
  sent: CrewVoteSent | null;
  reveal: CrewReveal | null;
  hints: CrewHint[];
  onVote: (target: string | null) => void;
}) {
  const say = useSay();
  if (!crew) return null;
  const name = crew.name;
  const voting = crew.voting && !reveal;
  if (!name && !reveal) return null;

  const locked = sent !== null;
  const targets = voteTargets(crew);
  const role = reveal ? null : cardLine(crew.card, say);
  const about = reveal ? null : cardAbout(crew.card, say);
  const stands = reveal ? null : standingVote(crew, say);
  const skipPressed = sent ? sent.key === null : crew.skipped && crew.vote === null;

  return (
    <section className={"hunt-pick crew-phone" + (reveal ? " is-done" : "")} data-band={band} aria-label="Trust No One">
      {name && (
        <p className="hunt-you">
          <span aria-hidden="true">🎭 </span>{say(YOU_ARE)} <b>{name}</b>
        </p>
      )}
      {role && <p className="hunt-role">{role}</p>}
      {about && <p className="hunt-note">{about}</p>}
      {!name && !reveal && <p className="hunt-note">{noAliasNote(say)}</p>}
      {name && !reveal && crew.crew.length > 0 && <CrewList crew={crew} />}
      {!reveal && <CrewHints hints={hints} band={band} />}
      {voting && (
        <div className="hunt-guess">
          <h2 className="hunt-pick-title">{votePrompt(say)}</h2>
          <p className="hunt-note">{voteAbout(say)}</p>
          {targets.length === 0 ? (
            <p className="hunt-note">{noTargetsNote(say)}</p>
          ) : (
            <ul className="hunt-guess-list">
              {targets.map((a) => {
                const mine = sent ? sent.key === a.key : crew.vote?.key === a.key;
                return (
                  <li key={a.key}>
                    <button type="button" className={"hunt-dino" + (mine ? " is-mine" : "")} disabled={locked}
                            aria-pressed={mine} onClick={() => onVote(a.key)}>
                      <span className="hunt-dino-name">{a.name}</span>
                      {mine && <span className="hunt-opt-mine">{say("Your vote")}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button type="button" className={"hunt-back" + (skipPressed ? " is-mine" : "")} disabled={locked}
                  aria-pressed={skipPressed} onClick={() => onVote(null)}>
            {say(SKIP)}
          </button>
        </div>
      )}
      <div className="hunt-live" aria-live="polite">
        {locked && !reveal && <p className="hunt-note">{say("One moment…")}</p>}
        {reveal && <OwnCrewRevealCard reveal={reveal} />}
      </div>
      {stands && voting && <p className="hunt-gave">{stands}</p>}
    </section>
  );
}
