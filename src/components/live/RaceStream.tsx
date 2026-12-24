"use client";

import { useEffect, useRef, useState } from "react";
import { boatsText, boatProgress, finishedLine, inFrontLine, leaderAt, markOf, placeWord, type RaceBoat, type RaceHost } from "@/lib/raceFinish";
import { useSay } from "@/lib/say";
import "@/theme/race-finish.css";

/** A paper boat: a sail in the boat's colour and pattern on a dark hull. Decorative: the tag beside it says who it is. */
export function Ship({ mark }: { mark: string }) {
  return (
    <span className={"rf-ship " + mark} aria-hidden="true">
      <span className="rf-sail" />
      <span className="rf-hull" />
    </span>
  );
}

/** Whether the person asked their device for less motion. */
function usePrefersStill(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(prefers-reduced-motion: reduce)");
    setStill(q.matches);
    const on = () => setStill(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return still;
}

function Tag({ boat, index, say }: { boat: RaceBoat; index: number; say: ReturnType<typeof useSay> }) {
  const mark = markOf(index);
  return (
    <span className={"rf-tag " + mark.cls}>
      <b aria-hidden="true">{mark.letter}</b>
      <span>{boat.name}</span>
      {boat.boats > 1 && <span>{say("×{n}", { n: boat.boats })}</span>}
    </span>
  );
}

/**
 * The class screen's race (race-finish-design.md section 4). The boats' movement is staged from the server's result: the
 * middle of the race is for the show, and each boat is exactly home at the finishing time the server gave it, so the order
 * across the line is the drawn order. With reduced motion nothing moves: a still list in finish order shows the same result.
 * When places are hidden no boat is named first and all cross together.
 */
export function RaceStream({ race, serverNow, onSkip }: { race: RaceHost; serverNow: () => number; onSkip?: () => void }) {
  const say = useSay();
  const still = usePrefersStill();
  const lanes = useRef(new Map<string, HTMLElement>());
  const [lead, setLead] = useState<RaceBoat | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [over, setOver] = useState(false);

  const boats = race.ranked ? [...race.competitors].sort((a, b) => (a.place ?? 99) - (b.place ?? 99)) : race.competitors;
  const indexOf = (b: RaceBoat) => race.competitors.indexOf(b);

  useEffect(() => {
    if (still) {
      setOver(true);
      return;
    }
    let frame = 0;
    let lastText = 0;
    const tick = () => {
      const t = serverNow() - race.startedAt - race.countdownMs;
      const now = performance.now();
      for (const b of race.competitors) {
        const el = lanes.current.get(b.id);
        if (el) el.style.setProperty("--x", String(boatProgress(b, t, race.look)));
      }
      if (now - lastText > 250) {
        lastText = now;
        setCount(t < 0 ? Math.min(3, Math.ceil(-t / 1000)) : null);
        const l = race.ranked ? leaderAt(race.competitors, t, race.look) : null;
        setLead(l);
        for (const b of race.competitors) lanes.current.get(b.id)?.classList.toggle("is-lead", l !== null && l.id === b.id && t < race.runMs);
        setOver(t >= race.runMs);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [race, serverNow, still]);

  const winners = boats.filter((b) => b.place !== null && b.place <= 3);

  return (
    <section className="rf" aria-label={say("Race finish")}>
      <div className="rf-head">
        <h1>{say("Race finish")}</h1>
        <span className="gl-pill">{say("{boats} from {n} {who}", { boats: boatsText(race.boats, say), n: race.total, who: race.team ? say("teams") : say("players") })}</span>
        {onSkip && !over && <button type="button" className="gl-quiet" onClick={onSkip}>{say("Skip race")}</button>}
      </div>
      {count !== null && !still && <div className="rf-count" aria-hidden="true">{count}</div>}
      {still || over ? (
        <div className="rf-still">
          <ol>
            {boats.map((b) => (
              <li key={b.id}>
                {race.ranked && b.place !== null && <span className="rf-n">{placeWord(b.place, say)}</span>}
                <Ship mark={markOf(indexOf(b)).cls} />
                <Tag boat={b} index={indexOf(b)} say={say} />
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div className="rf-stream">
          {boats.map((b) => (
            <div className="rf-lane" key={b.id} ref={(el) => { if (el) lanes.current.set(b.id, el); else lanes.current.delete(b.id); }}>
              <span className="rf-gate" aria-hidden="true" />
              <span className="rf-line" aria-hidden="true" />
              <span className="rf-boat">
                <Ship mark={markOf(indexOf(b)).cls} />
                <Tag boat={b} index={indexOf(b)} say={say} />
              </span>
            </div>
          ))}
        </div>
      )}
      {over ? (
        <p className="rf-lead" role="status">{race.ranked ? finishedLine(winners, say) : say("Every boat crossed the line together!")}</p>
      ) : (
        <p className="rf-lead" aria-live="off">
          {race.ranked ? (lead ? inFrontLine(lead.name, say) : "") : say("The boats are racing...")}
        </p>
      )}
      {race.more > 0 && (
        <p className="rf-more">{say(race.ranked ? "and {n} more boats finished behind" : "and {n} more boats raced too", { n: race.more })}</p>
      )}
    </section>
  );
}
