import type { Band } from "../../lib/gameLook";
import {
  lastMoveText, PICK_OPTIONS, PICK_PROMPT, type PlayerStrike, type StrikeAck, strikeGave,
} from "../../lib/strike";
import { useSay } from "@/lib/say";

/*
 * The pick a student makes after a fully right answer in Strike and Shield (consent-gated-games-plan.md C5.4):
 * strike, or shield their own team's wall.
 *
 * What this screen does not do is the point of it. It never offers a team to aim at, let alone a classmate: a strike
 * reaches every other team's wall at once and the student chooses nothing about where it lands. It never reports a
 * score, because a strike touches none. And a student who says nothing shields: the wait note says so, so no child
 * taps Strike only because the clock is running.
 *
 * Two real buttons, in reading order, each with its name and what it does in words, so the pictures are decoration
 * (aria-hidden) and colour is never the only cue.
 */

/** A block on its way: a square with motion lines behind it. */
function StrikeArt() {
  return (
    <svg className="strike-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <rect className="strike-block" x="40" y="34" width="40" height="34" rx="6" />
      <rect className="strike-shine" x="46" y="40" width="28" height="10" rx="4" />
      <path className="strike-lines" d="M12 42 h20 M8 52 h24 M14 62 h18" />
    </svg>
  );
}

/** A shield: a plain crest with a band across it. */
function ShieldArt() {
  return (
    <svg className="strike-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path className="strike-shield" d="M50 14 l30 10 v26 q0 26 -30 38 q-30 -12 -30 -38 v-26Z" />
      <path className="strike-shine" d="M50 26 l18 6 v16 q0 17 -18 26Z" />
    </svg>
  );
}

/** The wall of the student's own team, as blocks and shields in a row. Words say the same thing beside it. */
function OwnWall({ strike }: { strike: PlayerStrike }) {
  const say = useSay();
  const standing = strike.wall ?? 0;
  const cells = Array.from({ length: strike.of }, (_, i) => i < standing);
  return (
    <div className="strike-own">
      <p className="strike-own-text">
        {say(strike.shields === 0 ? "Your wall: {n} of {total} blocks" : strike.shields === 1 ? "Your wall: {n} of {total} blocks, and one shield"
          : "Your wall: {n} of {total} blocks, and {shields} shields", { n: standing, total: strike.of, shields: strike.shields })}
      </p>
      <div className="strike-own-row" aria-hidden="true">
        {cells.map((up, i) => <span key={i} className={"strike-cell" + (up ? "" : " is-gone")} />)}
        {Array.from({ length: strike.shields }, (_, i) => <span key={"s" + i} className="strike-cell is-shield" />)}
      </div>
    </div>
  );
}

/**
 * The two buttons, and what came of them. {@code sent}: the choice pressed and not answered yet. {@code ack}: the
 * server's accepted answer for this pick, which ends it.
 */
export function StrikePick({ strike, band, sent, ack, onPick }: {
  strike: PlayerStrike;
  band: Band;
  sent: number | null;
  ack: StrikeAck | null;
  onPick: (choice: number) => void;
}) {
  const say = useSay();
  const chosen = ack ? ack.choice : sent;
  const locked = sent !== null || ack !== null;
  // The walls move when every pick is in, so what this one did only arrives with the next `strike` message.
  const moved = ack && strike.last && strike.last.index === ack.index &&
    (strike.last.kind === "SHIELD" || strike.last.reached > 0)
    ? lastMoveText(strike.last, say)
    : null;
  return (
    <section className={"strike-pick" + (ack ? " is-done" : "")} data-band={band} aria-label={say(PICK_PROMPT)}>
      <h2 className="strike-pick-title">{ack ? say("Your pick") : say(PICK_PROMPT)}</h2>
      <div className="strike-pick-row" role="group" aria-label={say(PICK_PROMPT)}>
        {PICK_OPTIONS.map((o, i) => (
          <button key={i} type="button" className={"strike-opt" + (chosen === i ? " is-mine" : "")}
                  disabled={locked} aria-pressed={chosen === i} onClick={() => onPick(i)}>
            {i === 0 ? <StrikeArt /> : <ShieldArt />}
            <span className="strike-opt-label">{say.known(o.label)}</span>
            <span className="strike-opt-text">{say.known(o.text)}</span>
            {chosen === i && <span className="strike-opt-mine">{say("Your pick")}</span>}
          </button>
        ))}
      </div>
      {sent !== null && !ack && <p className="strike-pick-note" role="status">{say("One moment…")}</p>}
      {ack && <p className="strike-pick-gave" role="status">{strikeGave(ack, say)}</p>}
      {moved && <p className="strike-pick-note">{moved}</p>}
      <OwnWall strike={strike} />
      {!locked && (
        <p className="strike-pick-note">{say("Take your time: if the class moves on, a shield goes up for you. Nobody's score changes either way.")}</p>
      )}
    </section>
  );
}
