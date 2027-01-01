"use client";

import { useId, useState } from "react";
import { useSay } from "@/lib/say";
import { finishText, Flower, GARDEN_TARGETS, gardenRound, makesTarget, pairText } from "@/lib/miniGames";

/**
 * Part run P5: "Garden pairs", a "While you wait" game. Each round shows eight flowers with numbers; the student picks two that
 * make the target. Wrong picks cost nothing; a round is done when every flower has its pair. Nothing is saved or sent.
 */
export function GardenPairs({ onClose }: { onClose: () => void }) {
  const say = useSay();
  const id = useId();
  const [round, setRound] = useState(0);
  const [flowers, setFlowers] = useState<Flower[]>(() => gardenRound(GARDEN_TARGETS[0]));
  const [gone, setGone] = useState<number[]>([]);
  const [picked, setPicked] = useState<number | null>(null);
  const [note, setNote] = useState(say("Pick two flowers that make {target}.", { target: GARDEN_TARGETS[0] }));
  const over = round >= GARDEN_TARGETS.length;
  const target = GARDEN_TARGETS[Math.min(round, GARDEN_TARGETS.length - 1)];

  function restart() {
    setRound(0);
    setFlowers(gardenRound(GARDEN_TARGETS[0]));
    setGone([]);
    setPicked(null);
    setNote(say("Pick two flowers that make {target}.", { target: GARDEN_TARGETS[0] }));
  }

  function choose(f: Flower) {
    if (over || gone.includes(f.id)) return;
    if (picked === null) {
      setPicked(f.id);
      setNote(say("{n} picked. Now one that makes {target} with it.", { n: f.value, target }));
      return;
    }
    if (picked === f.id) {
      setPicked(null);
      setNote(say("Pick two flowers that make {target}.", { target }));
      return;
    }
    const first = flowers.find((x) => x.id === picked)!;
    setPicked(null);
    if (!makesTarget(first.value, f.value, target)) {
      setNote(pairText(first.value, f.value, target, say));
      return;
    }
    const nowGone = [...gone, first.id, f.id];
    if (nowGone.length < flowers.length) {
      setGone(nowGone);
      setNote(pairText(first.value, f.value, target, say));
      return;
    }
    const next = round + 1;
    setRound(next);
    setGone([]);
    if (next >= GARDEN_TARGETS.length) {
      setNote(finishText(next, GARDEN_TARGETS.length, "You cleared the whole garden!", say));
    } else {
      setFlowers(gardenRound(GARDEN_TARGETS[next]));
      setNote(say("Round {n}: pick two flowers that make {target}.", { n: next + 1, target: GARDEN_TARGETS[next] }));
    }
  }

  return (
    <section className="stack" aria-labelledby={id}>
      <h3 id={id} style={{ color: "var(--sc-ink)" }}>{say("Garden pairs")}</h3>
      <p className="pub-fb-small" style={{ color: "var(--sc-ink)" }}>{say("Pick two flowers whose numbers add up to the target. It is only for fun: nothing is saved.")}</p>
      {!over && <p className="pub-fb-note">{say.parts("Target: {target} · round {n} of {total}", { target: <strong>{target}</strong>, n: round + 1, total: GARDEN_TARGETS.length })}</p>}
      <p role="status" className="pub-fb-note">{note}</p>
      {!over && (
        <div className="row" role="group" aria-label={say("Flowers, target {target}", { target })} style={{ flexWrap: "wrap", gap: 8 }}>
          {flowers.map((f) => (
            <button key={f.id} type="button" className={"btn" + (picked === f.id ? " btn-primary" : "")}
                    disabled={gone.includes(f.id)} aria-pressed={picked === f.id}
                    aria-label={gone.includes(f.id) ? say("{value}, paired", { value: f.value }) : String(f.value)} onClick={() => choose(f)}>
              <span aria-hidden="true">✿</span> {f.value}
            </button>
          ))}
        </div>
      )}
      {over && <button type="button" className="btn btn-primary" onClick={restart}>{say("Play again")}</button>}
      <button type="button" className="btn" onClick={onClose}>{say("Close the game")}</button>
    </section>
  );
}
