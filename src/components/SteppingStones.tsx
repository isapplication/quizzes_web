"use client";

import { useId, useState } from "react";
import { useSay } from "@/lib/say";
import { finishText, STONE_ROUNDS, stoneRound, StoneRound, stonesText } from "@/lib/miniGames";

/**
 * Part run P5: "Stepping stones", a "While you wait" game. A row of stones goes up (or down) by the same step with one
 * missing; the student picks the missing number from three. A wrong pick ends the crossing. Nothing is saved or sent.
 */
export function SteppingStones({ onClose }: { onClose: () => void }) {
  const say = useSay();
  const id = useId();
  const [round, setRound] = useState(1);
  const [row, setRow] = useState<StoneRound>(() => stoneRound(1));
  const [ended, setEnded] = useState<string | null>(null);
  const [best, setBest] = useState(0);

  function restart() {
    setRound(1);
    setRow(stoneRound(1));
    setEnded(null);
  }

  function choose(n: number) {
    if (ended) return;
    if (n !== row.answer) {
      setBest((b) => Math.max(b, round - 1));
      setEnded(say("The missing stone was {n}.", { n: row.answer }) + " " + finishText(round - 1, STONE_ROUNDS, "You crossed the river!", say));
      return;
    }
    if (round >= STONE_ROUNDS) {
      setBest(STONE_ROUNDS);
      setEnded(finishText(STONE_ROUNDS, STONE_ROUNDS, "You crossed the river!", say));
      return;
    }
    setRound(round + 1);
    setRow(stoneRound(round + 1));
  }

  return (
    <section className="stack" aria-labelledby={id}>
      <h3 id={id} style={{ color: "var(--sc-ink)" }}>{say("Stepping stones")}</h3>
      <p className="pub-fb-small" style={{ color: "var(--sc-ink)" }}>{say("The stones go up or down by the same step. Pick the missing one to cross. It is only for fun: nothing is saved.")}</p>
      <p role="status" className="pub-fb-note">
        {ended ? ended + (best > 0 ? " " + say("Best this visit: {best}.", { best }) : "") : say("Stone {n} of {total}: {stones}", { n: round, total: STONE_ROUNDS, stones: stonesText(row.stones, say) })}
      </p>
      {!ended && (
        <>
          <ol className="row" aria-label={say("The stones")} style={{ listStyle: "none", padding: 0, gap: 8, flexWrap: "wrap" }}>
            {row.stones.map((s, i) => (
              <li key={i} className={"chip" + (s === null ? " chip-warn" : "")}>{s === null ? "?" : s}</li>
            ))}
          </ol>
          <div className="row" role="group" aria-label={say("Which number is missing?")} style={{ gap: 8 }}>
            {row.options.map((n) => <button key={n} type="button" className="btn" onClick={() => choose(n)}>{n}</button>)}
          </div>
        </>
      )}
      {ended && <button type="button" className="btn btn-primary" onClick={restart}>{say("Play again")}</button>}
      <button type="button" className="btn" onClick={onClose}>{say("Close the game")}</button>
    </section>
  );
}
