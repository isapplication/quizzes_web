import type { Band } from "../../lib/gameLook";
import {
  kindLabel, type PickAck, pickGave, type PickKind, pickOptions, pickPrompt, revealText, type TakeGame, type TakeUnit,
} from "../../lib/take";
import { useSay } from "@/lib/say";

/*
 * The pick a student makes after a fully right answer in a collect-and-take game (consent-gated-games-plan.md C3.4):
 * one of three chests (Chest Quest), one of three codes (Code Breaker), or collect, shield or take (Gem Rush).
 *
 * This is the one place in the product where a student can take from anyone, so it is worth saying what it does not
 * do. It never offers a classmate to choose: a take reaches the whole class at once, a little each, or the bank. It
 * never says who gave, because the device is never told. And it can't lose the student anything: every button adds.
 *
 * The three are real buttons, in reading order, each with its name and what it does in words, so the pictures are
 * decoration (aria-hidden) and colour is never the only cue. Once the server answers, the same three buttons show what
 * each held, and the student's own is marked "Your pick" in words.
 */

/** A treasure chest, shut or open. Flat cartoon: a box with a lid and a clasp. */
function Chest({ open }: { open: boolean }) {
  return (
    <svg className="take-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {open ? (
        <>
          <path className="take-lid" d="M18 40 q0 -26 32 -26 q32 0 32 26 l-6 0 q0 -18 -26 -18 q-26 0 -26 18Z" />
          <ellipse className="take-shine" cx="50" cy="46" rx="26" ry="7" />
        </>
      ) : (
        <path className="take-lid" d="M18 48 q0 -24 32 -24 q32 0 32 24Z" />
      )}
      <rect className="take-box" x="18" y="48" width="64" height="34" rx="5" />
      <rect className="take-band" x="18" y="58" width="64" height="6" />
      <rect className="take-clasp" x="44" y="52" width="12" height="16" rx="3" />
    </svg>
  );
}

/** One key of a three-key code pad, with its number; a ring round it once it is known to be the code. */
function CodeKey({ n, right }: { n: number; right: boolean }) {
  return (
    <svg className="take-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <rect className="take-box" x="16" y="16" width="68" height="68" rx="14" />
      <rect className="take-shine" x="24" y="24" width="52" height="52" rx="9" />
      {right && <circle className="take-ring" cx="50" cy="50" r="30" />}
      <text className="take-key-n" x="50" y="64" textAnchor="middle">{n}</text>
    </svg>
  );
}

/** Gem Rush's three choices: a gem, a shield, and a gem with a small ring of dots (a little from everyone). */
function RushArt({ choice }: { choice: number }) {
  return (
    <svg className="take-art" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {choice === 1 ? (
        <>
          <path className="take-box" d="M50 14 l30 10 v24 q0 26 -30 38 q-30 -12 -30 -38 v-24Z" />
          <path className="take-shine" d="M50 26 l18 6 v16 q0 17 -18 26Z" />
        </>
      ) : (
        <>
          <path className="take-box" d="M30 30 h40 l14 18 l-34 36 l-34 -36Z" />
          <path className="take-shine" d="M30 30 h40 l-20 18Z" />
          {choice === 2 && [0, 1, 2, 3, 4].map((i) => (
            <circle key={i} className="take-dot" cx={14 + i * 18} cy="16" r="4" />
          ))}
        </>
      )}
    </svg>
  );
}

function Art({ game, choice, kind }: { game: TakeGame; choice: number; kind: PickKind | null }) {
  if (game === "CHEST_QUEST") return <Chest open={kind !== null} />;
  if (game === "CODE_BREAKER") return <CodeKey n={choice + 1} right={kind === "CRACKED"} />;
  return <RushArt choice={choice} />;
}

/**
 * The three buttons, and what came of them. {@code sent}: the choice pressed and not answered yet. {@code ack}: the
 * server's accepted answer for this pick, which ends it.
 */
export function TakePick({ game, unit, band, sent, ack, onPick }: {
  game: TakeGame;
  unit: TakeUnit;
  band: Band;
  sent: number | null;
  ack: PickAck | null;
  onPick: (choice: number) => void;
}) {
  const say = useSay();
  const options = pickOptions(game, say);
  const chosen = ack ? ack.choice : sent;
  const locked = sent !== null || ack !== null;
  const others = ack ? revealText(game, ack, say) : null;
  return (
    <section className={"take-pick" + (ack ? " is-done" : "")} data-band={band} data-game={game} aria-label={pickPrompt(game, say)}>
      <h2 className="take-pick-title">{ack ? say("Your pick") : pickPrompt(game, say)}</h2>
      <div className="take-pick-row" role="group" aria-label={pickPrompt(game, say)}>
        {options.map((o, i) => {
          // What this one held, once the server has said: every chest and code, or only the student's own choice.
          const held = ack ? (ack.reveal ? ack.reveal[i] : i === ack.choice ? ack.kind : null) : null;
          return (
            <button key={i} type="button" className={"take-opt" + (chosen === i ? " is-mine" : "")}
                    disabled={locked} aria-pressed={chosen === i} onClick={() => onPick(i)}>
              <Art game={game} choice={i} kind={held} />
              <span className="take-opt-label">{o.label}</span>
              <span className="take-opt-text">{held && game !== "GEM_RUSH" ? kindLabel(held, say) : o.text}</span>
              {chosen === i && <span className="take-opt-mine">{say("Your pick")}</span>}
            </button>
          );
        })}
      </div>
      {sent !== null && !ack && <p className="take-pick-note" role="status">{say("One moment…")}</p>}
      {ack && ack.kind && <p className="take-pick-gave" role="status">{pickGave(ack.kind, ack.gained, unit, say)}</p>}
      {others && <p className="take-pick-note">{others}</p>}
      {!locked && <p className="take-pick-note">{say("Take your time: if the class moves on, your pick is made for you and you lose nothing.")}</p>}
    </section>
  );
}
