"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { JourneyButtons, JourneyClock, JourneyCount, RoundStudents, SharedQuestion, SharedQuestionsReport, stillAnswering, Totals } from "@/components/live/ClassEscape";
import { useNow } from "@/components/live/OwnPace";
import { Stage3D } from "@/components/live/Stage3D";
import { type Ending, type EscapeReport, type HostEscape, type Place, rightCountText, stageOf } from "@/lib/classEscape";
import type { Band } from "@/lib/gameLook";
import { LAKES, LAND, type Outline } from "@/lib/globeLand";
import { alongWay, flatLines, lonLat } from "@/lib/globePath";
import type { TrekCode } from "@/lib/globeSetup";
import { type GlobeView, globeView, journeyLine, stopOutcome, stopText, timeUsedText, type TrekPlace, trekNews, trekOf, trekOutcome, TREKS, whereNow, waysOf } from "@/lib/globeTrek";
import type { OwnHost } from "@/lib/ownPace";
import { useSay } from "@/lib/say";
import "@/theme/globe-trek.css";

/*
 * Globe Trek on the class screen: the Earth with the class on its route, the place they are at, the shared question at
 * each stop, the ending and the report. The clock, the students' dots and the shared question are the class escape's
 * (ClassEscape.tsx). The globe is for the eye only: where the class is and what is there is always written beside it.
 * The phones' parts are in GlobeTrekPhone.tsx, so that no phone fetches the globe or the map.
 */

const openGlobe = () => import("@/lib/stage3d/globeScene").then((m) => m.openGlobe3D);

// ---------------------------------------------------------------- the flat map

const outline = (points: Outline | [number, number][]) => points.map(([lon, lat]) => lon.toFixed(1) + " " + (-lat).toFixed(1)).join("L");
const shapes = (all: Record<string, Outline>) => Object.values(all).map((o) => "M" + outline(o) + "Z").join("");
const LAND_PATH = shapes(LAND);
const LAKES_PATH = shapes(LAKES);

const VEHICLE_SHAPES = {
  SHIP: "M-6 1H6L4 4.5H-4.5ZM-4 0V-2.5H2.5L3.5 0ZM-2.5-3V-5.5H-.5V-3Z",
  PLANE: "M6.5 0C6.5-.9 5.5-1.1 4.5-1.1H1.5L-1.5-6H-3L-1.6-1.1H-4.5L-6-2.8H-7L-6.2 0L-7 2.8H-6L-4.5 1.1H-1.6L-3 6H-1.5L1.5 1.1H4.5C5.5 1.1 6.5.9 6.5 0Z",
  TRAIN: "M-7-3H3.5C5.5-3 7-.5 7 1.5V3H-7ZM-5.5-1.8V0H-3V-1.8ZM-2-1.8V0H.5V-1.8ZM1.5-1.8V0H4.8C4.4-1 3.8-1.8 3.2-1.8Z",
} as const;

/** The whole journey on a flat map: what the globe shows, for a screen without 3D. Each stop has its number, and a tick when it is behind the class. */
export function FlatMap({ view }: { view: GlobeView }) {
  const { trek, at, opened } = view;
  const ways = waysOf(trek);
  const line = (points: Parameters<typeof flatLines>[0]) => flatLines(points).map((l) => "M" + outline(l)).join("");
  const [lon, lat] = lonLat(whereNow(view));
  const ahead = lonLat(whereNow({ trek, at: { ...at, part: Math.min(1, at.part + 0.02) } }))[0];
  const by = trek.stops[at.leg].by;
  return (
    <svg className="gt-map" viewBox="-180 -84 360 144" aria-hidden="true">
      <rect x="-180" y="-84" width="360" height="144" className="gt-sea" />
      <path d={LAND_PATH} className="gt-land" />
      <path d={LAND_PATH} className="gt-land" transform="translate(-360)" />
      <path d={LAKES_PATH} className="gt-sea" />
      {ways.map((way, i) => <path key={i} d={line(alongWay(way, 40))} className="gt-ahead" />)}
      {ways.slice(0, at.leg + 1).map((way, i) => <path key={i} d={line(alongWay(way, 40, 0, i < at.leg ? 1 : at.part))} className="gt-gone" />)}
      {[trek.start, ...trek.stops].map((p, i) => (
        <g key={p.name} transform={`translate(${p.lon} ${-p.lat})`} className={"gt-stop" + (i <= opened ? " is-visited" : "")}>
          <circle r={i === 0 ? 2.4 : 4.6} />
          {i > 0 && <text textAnchor="middle" dominantBaseline="central">{i <= opened ? "✓" : i}</text>}
        </g>
      ))}
      <path d={VEHICLE_SHAPES[by]} className="gt-vehicle" transform={`translate(${lon.toFixed(1)} ${(-lat - 7).toFixed(1)}) scale(${ahead < lon && lon - ahead < 180 ? -1 : 1} 1)`} />
    </svg>
  );
}

// ---------------------------------------------------------------- the globe, and the place beside it

/** The globe over the flat map. {@code close}: the class stands at a stop. */
function Globe({ view, label, flatOnly }: { view: GlobeView; label: string; flatOnly: boolean }) {
  return <Stage3D flat={<FlatMap view={view} />} load={openGlobe} state={view} label={label} flatOnly={flatOnly} idle />;
}

/** The same picture for as long as nothing in it changed, so that the globe is told only what is new. */
function useGlobeView(place: Place, close: boolean): GlobeView {
  const say = useSay();
  const { trek, step, opened, escaped } = place;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the place comes new with every message; these are what the picture shows of it.
  return useMemo(() => globeView(place, close, say), [trek, step, opened, escaped, close, say]);
}

/** Where the class is, or was last: the place, its country and continent, and something to know about it. */
function PlaceCard({ place, fact, children }: { place: TrekPlace; fact: string | null; children?: ReactNode }) {
  const say = useSay();
  return (
    <section className="gl-card gt-place" aria-labelledby="gt-place">
      <h2 id="gt-place">{say.known(place.name)}</h2>
      <p className="gt-where">{[...new Set([place.country, place.continent])].map((w) => say.known(w)).join(" · ")}</p>
      {fact && <p>{say.known(fact)}</p>}
      {children}
    </section>
  );
}

/** Every stop of the route in order, in words. */
function Stops({ view }: { view: GlobeView }) {
  const say = useSay();
  return (
    <ol className="gt-stops" aria-label={say("The stops")}>
      {view.names.slice(1).map((name, i) => (
        <li key={name} className={"ce-chip" + (i < view.opened ? " is-visited" : "")}>
          {i + 1}. {name}{i < view.opened && <> <span aria-hidden="true">✓</span><span className="sr-only">{say("visited")}</span></>}
        </li>
      ))}
    </ol>
  );
}

// ---------------------------------------------------------------- the class screen

/** The class screen while the round runs. Names nobody, and shows a question only while the whole class answers it. */
export function TrekHost({ escape, own, band, serverNow, onAddMinute, onEnd }: {
  escape: HostEscape; own: OwnHost | null; band: Band; serverNow: () => number; onAddMinute: () => void; onEnd: () => void;
}) {
  const say = useSay();
  const now = useNow(serverNow);
  const stage = stageOf(escape);
  const stop = escape.result ?? escape.beat ?? escape.held;
  // The stop that has just opened is behind the class on this screen at once; the journey itself moves on when the round resumes.
  const place = escape.result?.opens ? { ...escape.place, opened: Math.max(escape.place.opened, escape.result.shelter) } : escape.place;
  const view = useGlobeView(place, stage !== null);
  if (own && now < own.startsAt) return <JourneyCount startsAt={own.startsAt} now={now} />;

  const trek = trekOf(place.trek);
  const label = stop ? stopText(stop, place.trek, say) : "";
  const reached = stop ? stop.shelter : place.opened;
  const told = reached > 0 ? trek.stops[reached - 1] : null;
  const outcome = escape.result ? stopOutcome(escape.result, say) : "";
  // One polite region for the whole journey. It changes when the journey reaches a new moment, never with every step.
  const news = stage === "LOOK" ? say("Look up!") + " " + label + ". " + say("The clock has stopped. One question for all of us.")
    : stage === "OPEN" ? stillAnswering(escape, now) ? say("Some students have extra time and are still answering.") : say("Answer on your phone. You can change your answer until the question closes.")
      : stage === "RESULT" && escape.result ? outcome + " " + rightCountText(escape.result, say) : trekNews(escape, now, own?.moving ?? 1, say);
  return (
    <div className={"ce gt" + (stage === "OPEN" ? " is-asking" : "")}>
      {stage === "LOOK" && (
        <div className="gl-card ce-look">
          <h1>{say("Look up!")}</h1>
          <p>{label}</p>
        </div>
      )}
      <SharedQuestion escape={escape} band={band} now={now} serverNow={serverNow} label={label} outcome={outcome} />
      <div className="gt-stage">
        <Globe view={view} label={journeyLine(place, say)} flatOnly={place.flatOnly} />
        <PlaceCard place={told ?? trek.start} fact={told?.fact ?? null}>{!told && <p>{say("This is where our journey starts.")}</p>}</PlaceCard>
      </div>
      <p className="ce-line">{journeyLine(place, say)}</p>
      <p className={"ce-news" + (news ? "" : " is-empty") + (stage ? " sr-only" : "")} role="status">{news}</p>
      <Stops view={view} />
      <Totals right={escape.right}><JourneyClock escape={escape} now={now} /></Totals>
      {own && !stop && <RoundStudents own={own} />}
      <JourneyButtons escape={escape} onAddMinute={onAddMinute} onEnd={onEnd} />
    </div>
  );
}

/** The ending on the class screen: how far the class travelled together. No places, no awards and no names. */
export function TrekEnd({ ending }: { ending: Ending }) {
  const say = useSay();
  const { place } = ending;
  const view = useGlobeView(place, false);
  const trek = trekOf(place.trek);
  const reached = place.shelters.filter((s) => place.step >= s).length;
  const told = reached > 0 ? trek.stops[reached - 1] : null;
  return (
    <div className="ce gt">
      <h1 className="gl-title">{trekOutcome(ending, say)}</h1>
      <div className="gt-stage">
        <Globe view={view} label={journeyLine(place, say)} flatOnly={place.flatOnly} />
        <PlaceCard place={told ?? trek.start} fact={told?.fact ?? null} />
      </div>
      <Stops view={view} />
      <Totals right={ending.right}><li className="ce-chip">{say("Time used")} <b>{timeUsedText(ending, say)}</b></li></Totals>
    </div>
  );
}

// ---------------------------------------------------------------- the journey without a game (How to play)

/** One route to look at, stop by stop, before hosting it: the globe, the places and what the class is told there. */
export function TrekPreview() {
  const say = useSay();
  const [code, setCode] = useState<TrekCode>(TREKS[0].code);
  /** Halves of a leg: an even number stands at a place, an odd one is on the way to the next. */
  const [halves, setHalves] = useState(0);
  const trek = trekOf(code);
  const last = trek.stops.length * 2;
  const place: Place = { route: last, legs: trek.stops.length, shelters: trek.stops.map((_, i) => (i + 1) * 2), step: halves, opened: Math.floor(halves / 2), escaped: false, trek: code, flatOnly: false };
  const standing = halves % 2 === 0;
  const view = useGlobeView(place, standing && halves > 0);
  const told = halves >= 2 ? trek.stops[Math.floor(halves / 2) - 1] : null;
  // The class is on its way for a moment, then arrives by itself.
  useEffect(() => {
    if (standing) return;
    const arrives = window.setTimeout(() => setHalves((h) => h + 1), 3_500);
    return () => window.clearTimeout(arrives);
  }, [standing, halves]);
  return (
    <div className="gt gt-preview">
      <fieldset className="ce-legs">
        <legend>{say("The route to look at")}</legend>
        {TREKS.map((t) => (
          <label key={t.code} className="check">
            <input type="radio" name="gt-preview" checked={t.code === code} onChange={() => { setCode(t.code); setHalves(0); }} />
            <span>{say.known(t.name)}</span>
          </label>
        ))}
      </fieldset>
      <div className="gt-stage">
        <Globe view={view} label={journeyLine(place, say)} flatOnly={false} />
        <PlaceCard place={told ?? trek.start} fact={told?.fact ?? null}>
          <button type="button" className="btn btn-secondary" disabled={!standing} onClick={() => setHalves(halves === last ? 0 : halves + 1)}>
            {halves === last ? say("Start again") : say("Travel to the next stop")}</button>
        </PlaceCard>
      </div>
      <p className="muted" role="status">{journeyLine(place, say)}</p>
    </div>
  );
}

// ---------------------------------------------------------------- the report

/** The trek in the report: how far the class travelled, each shared question and what to teach again, and each student's part. */
export function TrekReport({ report, questions }: { report: EscapeReport; questions: { number: number; text: string }[] }) {
  const say = useSay();
  const { ending } = report;
  const view = useGlobeView(ending.place, false);
  return (
    <section className="ce-report" aria-labelledby="report-trek">
      <h2 id="report-trek">{say("The Globe Trek")}</h2>
      <p>{say.known(trekOf(ending.place.trek).name)}: {trekOutcome(ending, say)}</p>
      <div className="gt-report-map"><FlatMap view={view} /></div>
      <Stops view={view} />
      <ul className="ce-strip">
        <li className="ce-chip">{say("Right answers")} <b>{ending.right}</b></li>
        <li className="ce-chip">{say("Time used")} <b>{timeUsedText(ending, say)}</b></li>
      </ul>
      <SharedQuestionsReport report={report} questions={questions} stop={say("Stop")} opened={say("The journey went on")} />
      <p className="muted">{say("A step is a cheer for the class, not a mark: it never reaches the gradebook.")}</p>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-trek-students">
        <table>
          <caption id="report-trek-students">{say("Each student's part in the journey")}</caption>
          <thead>
            <tr><th scope="col">{say("Student")}</th><th scope="col" className="num">{say("Steps")}</th><th scope="col" className="num">{say("Shared questions right")}</th></tr>
          </thead>
          <tbody>
            {report.students.map((s, i) => (
              <tr key={i}>
                <th scope="row" dir="auto">{s.name}</th>
                <td className="num">{s.pushes}</td>
                <td className="num">{s.beatsRight} / {s.beatsAnswered}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
