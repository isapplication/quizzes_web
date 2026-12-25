"use client";

import { type CSSProperties, useEffect, useState } from "react";
import { useSay } from "@/lib/say";
import {
  clock, firstText, firstTimePercent, type OwnFirst, type OwnHost, type OwnProgress, type OwnReport, type OwnResult, reachedText, resultLine,
  stuckText,
} from "@/lib/ownPace";
import "@/theme/own-pace.css";

/*
 * The Own-pace round: the class screen's clock and anonymous boxes, and the phone's round bar and cards. The game server
 * decides every question, return and point; these only draw what it says (lib/ownPace.ts). The class screen never gets a
 * name or a question, and nothing here is only a colour: boxes carry a fill, a tick or hatching, and counts are numbers.
 */

/** The server's clock, read twice a second. */
export function useNow(serverNow: () => number, every = 500): number {
  const [now, setNow] = useState(() => serverNow());
  useEffect(() => {
    const id = window.setInterval(() => setNow(serverNow()), every);
    return () => window.clearInterval(id);
  }, [serverNow, every]);
  return now;
}

/** A progress bar that says nothing to a screen reader: the numbers beside it do. */
function Bar({ percent }: { percent: number }) {
  return <div className="op-bar" aria-hidden="true" style={{ "--p": Math.max(0, Math.min(100, percent)) + "%" } as CSSProperties} />;
}

/** The classroom screen while the round runs: the 3-2-1, then the clock, the class's counts and one box for each student. */
export function OwnPaceHost({ own, serverNow, onEnd }: { own: OwnHost; serverNow: () => number; onEnd: () => void }) {
  const say = useSay();
  const now = useNow(serverNow);
  if (now < own.startsAt) {
    const n = Math.max(1, Math.ceil((own.startsAt - now) / 1000));
    return (
      <div className="op op-count" role="status" aria-label={say("Starting in {n}", { n })}>
        <b aria-hidden="true">{n}</b>
      </div>
    );
  }
  const left = own.endsAt - now;
  const total = Math.max(1, own.endsAt - own.startsAt);
  const over = left <= 0;
  return (
    <div className="op">
      <div className="op-top">
        <div className="gl-card op-clock">
          <small>{over ? say("Time is up") : say("Time left")}</small>
          <b role="timer" aria-label={clock(left)}>{clock(left)}</b>
          <Bar percent={over ? 100 : ((total - left) * 100) / total} />
        </div>
        <div className="gl-card op-clock">
          <small>{say("Right answers so far")}</small>
          <b>{own.right}</b>
        </div>
      </div>
      <ul className="op-chips" aria-label={say("The class")}>
        <li className="op-chip">{say("Moving")} <b>{own.moving}</b></li>
        <li className="op-chip">{say("Finished")} <b>{own.finished}</b></li>
        {own.offline > 0 && <li className="op-chip">{say("Offline")} <b>{own.offline}</b></li>}
      </ul>
      {own.stuck > 0 && <p className="op-note is-warn" role="status">{stuckText(own.stuck, say)}</p>}
      {over && own.moving > 0 && <p className="op-note" role="status">{say("Time is up. Students are finishing the question they are on.")}</p>}
      {over && own.extraTime && <p className="op-note" role="status">{say("Some students have extra time and are still playing.")}</p>}
      <ul className="op-grid" aria-label={say("Class progress, one box for each student. No names are shown.")}>
        {own.dots.map((d, i) => (
          <li key={i} className={"op-dot" + (d.state === 1 ? " is-done" : d.state === 2 ? " is-off" : "")}
              style={{ "--p": d.fill + "%" } as CSSProperties}>
            <i aria-hidden="true" />
            <span aria-hidden="true">{d.state === 1 ? "✓" : d.state === 2 ? "–" : ""}</span>
          </li>
        ))}
      </ul>
      <div className="gl-row center">
        <button type="button" className="gl-quiet" onClick={onEnd}>{say("End now")}</button>
      </div>
    </div>
  );
}

/** The podium's extra line: who got the most right the first time, beside the points podium. */
export function OwnFirstList({ first }: { first: OwnFirst[] }) {
  const say = useSay();
  if (first.length === 0) return null;
  return (
    <section className="op" aria-label={say("Most right the first time")}>
      <h2 className="gl-sub" style={{ textAlign: "center", margin: 0 }}>{say("Most right the first time")}</h2>
      <ul className="op-first">
        {first.map((f) => <li key={f.rank + f.name}><span dir="auto">{firstText(f, say)}</span></li>)}
      </ul>
    </section>
  );
}

/** A phone's strip above the question: the clock, how far through, and that a missed one comes back. */
/** {@code through}: a class escape stopped the clock because the class got through, so the bar must not say the time ran out. */
export function OwnRoundBar({ endsAt, progress, back, closing, serverNow, through = false }: {
  endsAt: number; progress: OwnProgress | null; back: boolean; closing: boolean; serverNow: () => number; through?: boolean;
}) {
  const say = useSay();
  const now = useNow(serverNow, 1000);
  const left = endsAt - now;
  return (
    <div className="op-round">
      {left > 0 ? <span className="gl-pill" role="timer" aria-label={say("Round ends in {time}", { time: clock(left) })}>{clock(left)}</span>
        : <span className="gl-pill">{through ? say("We got through!") : say("Time is up")}</span>}
      {progress && <span className="gl-pill">{reachedText(progress, say)}</span>}
      {back && <span className="gl-pill op-back">↻ {say("Second look: half the points")}</span>}
      {closing && left <= 0 && <p className="gl-sub" role="status" style={{ flex: "1 1 100%", margin: 0 }}>{through ? say("Finish this question: it still counts.") : say("Time is up. Finish this question.")}</p>}
    </div>
  );
}

/** What a phone shows between questions: how that one went, the right answer after a miss, and where it stands. */
export function OwnResultCard({ result, through = false }: { result: OwnResult; through?: boolean }) {
  const say = useSay();
  return (
    <div className="gl-center gl-in">
      <div className={"gl-card op-card " + (result.correct ? "is-right" : "is-miss")} role="status">
        <div className="op-big">{resultLine(result, say)}</div>
        {result.points > 0 && <div className="op-pts">{say("+{n} points", { n: result.points.toLocaleString() })}</div>}
        {!result.correct && result.rightAnswer && result.rightAnswer.length > 0 && (
          <div className="gl-sub">{say.parts("The answer was {answer}", { answer: <span className="op-right">{result.rightAnswer.join(", ")}</span> })}</div>
        )}
        {result.progress && <div className="gl-sub">{reachedText(result.progress, say)}</div>}
      </div>
      {result.finished || result.timeUp ? (
        <>
          <div className="gl-big" role="status">{result.finished ? say("You finished every question!") : through ? say("We got through!") : say("Time is up!")}</div>
          <div className="gl-sub">{say("Waiting for the class")}<span className="gl-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></div>
        </>
      ) : <div className="gl-sub">{say("Next question in a moment")}<span className="gl-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></div>}
    </div>
  );
}

/** The phone's screens with no question: the 3-2-1, checking an answer, and the end of this student's round. */
export function OwnWait({ kind, startsAt, progress, serverNow }: {
  kind: "countdown" | "checking" | "timeUp" | "done"; startsAt: number; progress: OwnProgress | null; serverNow: () => number;
}) {
  const say = useSay();
  const now = useNow(serverNow, 250);
  if (kind === "countdown") {
    const n = Math.ceil((startsAt - now) / 1000);
    return (
      <div className="gl-center gl-in">
        <div className="gl-sub">{say("Get ready")}</div>
        {n > 0 && <div className="gl-big" role="status" aria-label={say("Starting in {n}", { n })}><span aria-hidden="true">{n}</span></div>}
      </div>
    );
  }
  if (kind === "checking") {
    return <div className="gl-center gl-in"><div className="gl-big" role="status">{say("Checking…")}</div></div>;
  }
  return (
    <div className="gl-center gl-in">
      <div className="gl-big" role="status">{kind === "done" ? say("You finished every question!") : say("Time is up!")}</div>
      {progress && <div className="gl-sub">{reachedText(progress, say)}</div>}
      <div className="gl-sub">{say("Waiting for the class")}<span className="gl-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></div>
    </div>
  );
}

/** The report's round section: one table by student and one by question. Honest about what the numbers are. */
export function OwnPaceReport({ report, questions }: { report: OwnReport; questions: { number: number; text: string }[] }) {
  const say = useSay();
  return (
    <section className="op-report" aria-labelledby="report-round">
      <h2 id="report-round">{say("The own-pace round")}</h2>
      <p className="muted">{say("{n} students finished every question before the {min} minutes ended.", { n: report.finishedEarly, min: report.minutes })}</p>
      <p className="muted">{say("Right the first time counts only a question's first showing, so a return never raises it.")}</p>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-round-students">
        <table>
          <caption id="report-round-students" className="sr-only">{say("Each student's round")}</caption>
          <thead>
            <tr>
              <th scope="col">{say("Student")}</th><th scope="col" className="num">{say("Reached")}</th>
              <th scope="col" className="num">{say("Right the first time")}</th><th scope="col" className="num">{say("Right on a return")}</th>
              <th scope="col" className="num">{say("Passed")}</th><th scope="col" className="num">{say("Points")}</th>
            </tr>
          </thead>
          <tbody>
            {report.students.map((s, i) => {
              const pct = firstTimePercent(s.firstRight, s.reached);
              return (
                <tr key={i}>
                  <th scope="row" dir="auto">{s.name}</th>
                  <td className="num">{s.reached} / {report.questions}</td>
                  <td className="num">{s.firstRight}{pct !== null ? " (" + pct + "%)" : ""}</td>
                  <td className="num">{s.returnRight}</td>
                  <td className="num">{s.passes}</td>
                  <td className="num">{s.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-round-questions">
        <table>
          <caption id="report-round-questions" className="sr-only">{say("Each question in the round")}</caption>
          <thead>
            <tr>
              <th scope="col" className="num">{say("Question")}</th><th scope="col" className="num">{say("Right the first time")}</th>
              <th scope="col" className="num">{say("Came back")}</th><th scope="col" className="num">{say("Right on a return")}</th>
              <th scope="col" className="num">{say("Passed")}</th>
            </tr>
          </thead>
          <tbody>
            {report.questionFigures.map((q) => {
              const text = questions.find((x) => x.number === q.index + 1)?.text ?? "";
              return (
                <tr key={q.index}>
                  <th scope="row"><span className="num">{q.index + 1}</span> <span dir="auto">{text.length > 70 ? text.slice(0, 70) + "…" : text}</span></th>
                  <td className="num">{q.firstRight} / {q.firstAnswered}</td>
                  <td className="num">{q.returns}</td>
                  <td className="num">{q.returnsRight}</td>
                  <td className="num">{q.passes}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
