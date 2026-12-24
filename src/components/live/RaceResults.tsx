"use client";

import { boatsText, markOf, phoneBoatsLine, phonePlaceLine, phoneRightLine, placeWord, type RacePhone, type RaceSummary } from "@/lib/raceFinish";
import { useSay } from "@/lib/say";
import { Ship } from "@/components/live/RaceStream";
import "@/theme/race-finish.css";

/**
 * The two results of a Race finish side by side (race-finish-design.md section 4): "Race winners", a chance result, and "Most
 * right answers", who knew the most. Luck never hides who learned the material. When places are hidden, neither is told.
 */
export function RaceResults({ race }: { race: RaceSummary }) {
  const say = useSay();
  if (!race.ranked) {
    return (
      <section className="rf" aria-label={say("Race finish")}>
        <div className="rf-card"><h2>{say("The whole class finished!")}</h2><p className="rf-note">{say("Every boat crossed the line together. No places are shown in this game.")}</p></div>
      </section>
    );
  }
  return (
    <section className="rf" aria-label={say("Race finish")}>
      <div className="rf-results">
        <div className="rf-card">
          <h2>{say("Race winners")}</h2>
          <p className="rf-note">{say("A bit of luck decides the race.")}</p>
          <ol>
            {race.winners.map((w, i) => (
              <li key={w.place + w.name}>
                <span className="rf-tag-line"><Ship mark={markOf(i).cls} /> <b>{w.name}</b> <span className="rf-note">{placeWord(w.place, say)} · {boatsText(w.boats, say)}</span></span>
              </li>
            ))}
          </ol>
        </div>
        <div className="rf-card is-knew">
          <h2>{say("Most right answers")}</h2>
          <p className="rf-note">{say("This shows who knew the most.")}</p>
          <ol>
            {race.knew.map((k) => (
              <li key={k.rank + k.name}>
                <b>{k.name}</b>{" "}
                <span className="rf-note">
                  {race.team ? say("{n} of {total} right on average", { n: Number.isInteger(k.right) ? k.right : k.right.toFixed(1), total: k.scored })
                    : say("{n} of {total} right", { n: k.right, total: k.scored })}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p className="rf-note">{say("The race changes no points and no marks.")}</p>
    </section>
  );
}

/**
 * A phone's card: before and during the race it says how many boats there are and where they came from, and to look up;
 * after it, the place (only where places are shown) and always the right answers beside it. No moving picture on a phone.
 */
export function RacePhoneCard({ race, done }: { race: RacePhone; done: boolean }) {
  const say = useSay();
  return (
    <div className="rf-phone" role="status">
      {!done ? (
        <>
          <div className="gl-big">{say("Look up!")}</div>
          <p>{phoneBoatsLine(race, say)}</p>
          <div className="rf-mine" aria-hidden="true">
            {Array.from({ length: Math.min(12, race.boats) }, (_, i) => <Ship key={i} mark={markOf(i).cls} />)}
          </div>
          <p className="rf-note">{say("The race is on the class screen. It takes about 30 seconds.")}</p>
        </>
      ) : (
        <>
          <div className="gl-big">{phonePlaceLine(race, say)}</div>
          <p><b>{phoneRightLine(race, say)}</b></p>
          <p className="rf-note">{say("The race is a bit of luck. It changes no points and no marks.")}</p>
        </>
      )}
    </div>
  );
}
