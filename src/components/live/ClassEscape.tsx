"use client";

import { GradeChip } from "@/components/GradeChip";
import { type CSSProperties, type ReactNode, useId } from "react";
import { useNow } from "@/components/live/OwnPace";
import { HostOpenAnswers, type HostQuestion, HostQuestionPicture } from "@/components/live/HostQuestion";
import { PassageView } from "@/components/live/SlideExtras";
import { QuestionSolid } from "@/components/live/Solid";
import { QuestionSound } from "@/components/AudioField";
import { MathText } from "@/components/MathText";
import { GameTile, GameTimer } from "@/components/Stage";
import {
  answeredText, awardFigure, awardTitle, beatOutcome, type BeatResult, decksText, type Ending, ESCAPE_AWARDS, type EscapeAward, type EscapePhone, type EscapeReport,
  type EscapeSetupValue, escapeProblem, estimateEscape, type HostEscape, journeyText, leftNow, LEG_CHOICES, likelyToFinish, type Mine, mineText, myAwardText, myPartLines,
  newsText, oasisText, outcomeText, type Place, questionsNeeded, rightCountText, stageOf, stepText, stormAt, winnersText,
} from "@/lib/classEscape";
import type { Band } from "@/lib/gameLook";
import { clock, type OwnHost, stuckText } from "@/lib/ownPace";
import { pickOf } from "@/lib/questionTypes";
import { useSay } from "@/lib/say";
import "@/theme/own-pace.css";
import "@/theme/class-escape.css";

/*
 * Class escape: the setup on the Own-pace card, the class screen's journey and shared question, the phone's journey line
 * and stops, the ending and the report. The game server decides every push and every oasis; these only draw what it says
 * (lib/classEscape.ts). The drawn route is for the eye only: the same journey is always written out beside it. The class
 * screen names nobody until the three awards at the end, and shows a question only while the whole class answers it.
 */

// ---------------------------------------------------------------- setup

/** The class escape on the Own-pace card: one switch, and its choices once it is on. */
export function EscapeSetup({ value, onChange, minutes, questions, note }: {
  value: EscapeSetupValue; onChange: (next: EscapeSetupValue) => void; minutes: number; questions: number; note: string | null;
}) {
  const say = useSay();
  const id = useId();
  const set = (part: Partial<EscapeSetupValue>) => onChange({ ...value, ...part });
  const problem = escapeProblem(value, questions, minutes, say);
  return (
    <div className="ce-setup">
      <label className="check">
        <input type="checkbox" checked={value.on} onChange={(e) => set({ on: e.target.checked })} />
        <span>{say("Make it a class escape")}{" "}
          <span className="muted">{say("(the class crosses a desert ahead of a sandstorm: every three right answers push everyone forward, and at each oasis the whole class answers one question together)")}</span>{" "}<GradeChip game="ESCAPE" /></span>
      </label>
      {/* What the switch changed elsewhere on this card, said where the teacher is looking. */}
      <p className="muted" role="status" style={{ margin: 0 }}>{note}</p>
      {value.on && (
        <>
          <p className="muted">{say("Put the class screen where everyone can see it: the journey is on it.")}</p>
          <fieldset className="ce-legs">
            <legend>{say("How long the journey is")}</legend>
            {LEG_CHOICES.map((n) => (
              <label key={n} className="check">
                <input type="radio" name={id + "legs"} value={n} checked={value.legs === n} onChange={() => set({ legs: n })} />
                <span>{say("{n} legs, each ending at an oasis", { n })}{" "}<span className="muted">{say("(needs {n} questions)", { n: questionsNeeded(n) })}</span></span>
              </label>
            ))}
          </fieldset>
          <label htmlFor={id + "students"} style={{ fontWeight: 600 }}>{say("About how many students will play")}</label>
          <input id={id + "students"} type="number" inputMode="numeric" min={1} max={500} value={value.students} style={{ maxWidth: 120 }} aria-describedby={id + "hint"}
                 onChange={(e) => set({ students: Math.max(1, Math.min(500, Math.floor(Number(e.target.value)) || 1)) })} />
          <span id={id + "hint"} className="muted">{say("Only for the estimate below. The route is laid out for the students who are there when you press Start.")}</span>
          <div className={"ce-estimate" + (problem || !likelyToFinish(value.students, minutes, questions, value.legs) ? " is-short" : "")} role="status">
            {problem ? <span>{problem.message}</span> : (
              <>
                <span>{decksText(questions, value.legs, say)}</span>
                <span>{estimateEscape(value.students, minutes, questions, value.legs, say)}</span>
              </>
            )}
          </div>
          <label className="check">
            <input type="checkbox" checked={value.places} onChange={(e) => set({ places: e.target.checked })} />
            <span>{say("Show places and the points podium at the end")}{" "}
              <span className="muted">{say("(off: the game ends on the journey and three awards; you can still press Show points)")}</span></span>
          </label>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- the route

const at = (step: number, route: number) => ({ "--at": Math.max(0, Math.min(1, step / Math.max(1, route))) }) as CSSProperties;

function CaravanArt() {
  return (
    <svg viewBox="0 0 64 44" className="ce-art">
      <path d="M6 34 V22 q0-9 8-9 q4-9 10-1 q5-8 11 1 q7 0 9 8 l2-13 q1-4 6-4 h6 v5 h-6 l-3 20 q-1 5-5 5 v10 h-4 V34 H16 v10 h-4 V34 z" fill="currentColor" />
      <path d="M17 13 q8-6 17 0 v8 H17 z" className="ce-pack" />
    </svg>
  );
}

function StormArt() {
  return (
    <svg viewBox="0 0 64 44" className="ce-art">
      <path d="M4 10 h44 q8 0 8 6 t-8 6 M2 22 h30 M8 34 h36 q7 0 7 5 M44 4 h12 M20 28 h34" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

function OasisArt() {
  return (
    <svg viewBox="0 0 44 44" className="ce-art">
      <path d="M21 40 q-2-14 2-24 l3 1 q-3 10-1 23 z M24 16 q-10-10-18-1 q9-4 18 1 q-8 0-11 9 q6-7 11-9 q9-11 17-2 q-9-3-17 2 q8 1 10 9 q-4-7-10-9" fill="currentColor" />
      <ellipse cx="22" cy="40" rx="15" ry="3.5" className="ce-water" />
    </svg>
  );
}

/**
 * The route: the caravan, the oases and the storm behind. Decorative on purpose: {@link journeyText} says all of it in
 * words beside this, so no information is only a shape, a colour or a movement. An open oasis carries a tick.
 */
export function EscapeRoute({ place, storm }: { place: Place; storm: number }) {
  return (
    <div className="ce-route" aria-hidden="true">
      <div className="ce-way">
        <div className="ce-road" />
        <div className="ce-gone" style={at(place.step, place.route)} />
        {place.shelters.map((s, i) => (
          <div key={s + ":" + i} className={"ce-mark ce-oasis" + (i < place.opened ? " is-open" : "")} style={at(s, place.route)}>
            <span className="ce-tag">{i + 1}{i < place.opened ? " ✓" : ""}</span><OasisArt />
          </div>
        ))}
        {!place.escaped && <div className="ce-mark ce-storm" style={at(storm, place.route)}><StormArt /></div>}
        <div className="ce-mark ce-caravan" style={at(place.step, place.route)}><CaravanArt /></div>
      </div>
    </div>
  );
}

/** {@code pushes}: left out where every right answer is a step, so the two would say the same. */
export function Totals({ right, pushes, children }: { right: number; pushes?: number; children?: ReactNode }) {
  const say = useSay();
  return (
    <ul className="ce-strip" aria-label={say("The class")}>
      {children}
      <li className="ce-chip">{say("Right answers")} <b>{right}</b></li>
      {pushes !== undefined && <li className="ce-chip">{say("Pushes")} <b>{pushes}</b></li>}
    </ul>
  );
}

// ---------------------------------------------------------------- the class screen

/** The right answer on the class screen: the tiles with the right ones marked, or the answer in words for every other kind. */
function RightAnswer({ question, result }: { question: HostQuestion | null; result: BeatResult }) {
  const say = useSay();
  const pick = question ? question.pick ?? pickOf(question.qtype) : null;
  return (
    <>
      {question && (pick === "one" || pick === "many") ? (
        // No counts: the game server never says here how many chose each answer.
        <div className="gl-tiles" data-count={question.choices.length}>
          {question.choices.map((c, i) => (
            <GameTile key={i} index={i} text={c} picture={question.choiceImages?.[i]} state={result.correctIndexes.includes(i) ? "correct" : "dim"} />
          ))}
        </div>
      ) : result.rightAnswer && <p className="gl-card ce-answer">{say.parts("The answer was {answer}", { answer: <b><MathText text={result.rightAnswer} /></b> })}</p>}
      {result.explanation && <p className="gl-card ce-why"><MathText text={result.explanation} /></p>}
    </>
  );
}

/** The 3-2-1 before a round with a journey. */
export function JourneyCount({ startsAt, now }: { startsAt: number; now: number }) {
  const say = useSay();
  const n = Math.max(1, Math.ceil((startsAt - now) / 1000));
  return (
    <div className="ce ce-count" role="status" aria-label={say("Starting in {n}", { n })}>
      <b aria-hidden="true">{n}</b>
    </div>
  );
}

/** The class's time is up and the shared question is still open: someone has extra time. The second is for the server's own tick. */
export const stillAnswering = (escape: HostEscape, now: number) => stageOf(escape) === "OPEN" && !!escape.beat && now > escape.beat.closesAt + 1000;

/** The shared question on the class screen, while it is open and when it has closed. {@code label}: which stop it is for. {@code outcome}: what the answers did. */
export function SharedQuestion({ escape, band, now, serverNow, label, outcome, children }: {
  escape: HostEscape; band: Band; now: number; serverNow: () => number; label: string; outcome: string; children?: ReactNode;
}) {
  const say = useSay();
  const stage = stageOf(escape);
  const question = escape.beat ? (escape.beat.question as unknown as HostQuestion) : null;
  if (stage === "OPEN" && question && escape.beat) {
    return (
      <section className="ce-beat" aria-labelledby="ce-question">
        <div className="gl-row ce-beat-top">
          <span className="ce-chip">{label}</span>
          <GameTimer band={band} openedAt={escape.beat.opensAt} closesAt={escape.beat.closesAt} serverNow={serverNow} />
          <span className="ce-chip">{answeredText(escape.answered, escape.expected, say)}</span>
        </div>
        {stillAnswering(escape, now) && <p className="ce-line">{say("Some students have extra time and are still answering.")}</p>}
        <h1 id="ce-question" className="gl-card gl-q"><MathText text={question.text} /></h1>
        <HostQuestionPicture question={question} />
        <PassageView passage={question.passage} />
        <QuestionSolid key={"solid" + question.index} solid={question.solid} host />
        <QuestionSound audio={question.audio} />
        <HostOpenAnswers question={question} />
      </section>
    );
  }
  if (stage !== "RESULT" || !escape.result) return null;
  return (
    <section className="ce-beat" aria-labelledby="ce-outcome">
      <div className={"gl-card ce-look" + (escape.result.opens ? " is-open" : " is-shut")}>
        <h1 id="ce-outcome">{escape.result.opens ? "✓ " : ""}{outcome}</h1>
        <p>{label} · {rightCountText(escape.result, say)}</p>
        {children}
      </div>
      {question && <h2 className="gl-card gl-q ce-asked"><MathText text={question.text} /></h2>}
      <RightAnswer question={question} result={escape.result} />
    </section>
  );
}

/** The round's students as counts and anonymous dots. */
export function RoundStudents({ own }: { own: OwnHost }) {
  const say = useSay();
  return (
    <>
      <ul className="ce-strip" aria-label={say("The students")}>
        <li className="ce-chip">{say("On the move")} <b>{own.moving}</b></li>
        <li className="ce-chip">{say("Finished")} <b>{own.finished}</b></li>
        {own.offline > 0 && <li className="ce-chip">{say("Offline")} <b>{own.offline}</b></li>}
      </ul>
      {own.stuck > 0 && <p className="ce-line">{stuckText(own.stuck, say)}</p>}
      <ul className="op-grid ce-dots" aria-label={say("Class progress, one box for each student. No names are shown.")}>
        {own.dots.map((d, i) => (
          <li key={i} className={"op-dot" + (d.state === 1 ? " is-done" : d.state === 2 ? " is-off" : "")} style={{ "--p": d.fill + "%" } as CSSProperties}>
            <i aria-hidden="true" />
            <span aria-hidden="true">{d.state === 1 ? "✓" : d.state === 2 ? "–" : ""}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The journey's clock, which stands still at a stop and for good at the end. */
export function JourneyClock({ escape, now }: { escape: HostEscape; now: number }) {
  const say = useSay();
  const left = leftNow(escape, now);
  return (
    <li className="ce-chip">{stageOf(escape) ? say("Clock stopped at") : escape.place.escaped ? say("Time to spare") : left > 0 ? say("Time left") : say("Time is up")}{" "}
      <b role="timer" aria-label={clock(left)}>{clock(left)}</b></li>
  );
}

export function JourneyButtons({ escape, onAddMinute, onEnd }: { escape: HostEscape; onAddMinute: () => void; onEnd: () => void }) {
  const say = useSay();
  return (
    <div className="gl-row center">
      {!escape.place.escaped && escape.addsLeft > 0 && (
        <button type="button" className="gl-quiet" onClick={onAddMinute}>{say("+1 minute")}{" "}
          <span className="ce-small">{escape.addsLeft === 1 ? say("(once more)") : say("({n} times)", { n: escape.addsLeft })}</span></button>
      )}
      <button type="button" className="gl-quiet" onClick={onEnd}>{say("End now")}</button>
    </div>
  );
}

/**
 * The class screen while the round runs: the 3-2-1; then the journey, the clock, the class's totals and the anonymous
 * dots; and at an oasis "Look up!", the shared question with how many have answered, and how it went. No names.
 */
export function EscapeHost({ escape, own, band, serverNow, onAddMinute, onEnd }: {
  escape: HostEscape; own: OwnHost | null; band: Band; serverNow: () => number; onAddMinute: () => void; onEnd: () => void;
}) {
  const say = useSay();
  const now = useNow(serverNow);
  if (own && now < own.startsAt) return <JourneyCount startsAt={own.startsAt} now={now} />;
  const stage = stageOf(escape);
  const left = leftNow(escape, now);
  const storm = stormAt(left, escape.totalMs, escape.place.route);
  const moving = own?.moving ?? 0;
  const stop = escape.result ?? escape.beat ?? escape.held;
  // The oasis that has just opened is open on this screen at once; the journey itself moves on when the round resumes.
  const place = escape.result?.opens ? { ...escape.place, opened: Math.max(escape.place.opened, escape.result.shelter) } : escape.place;
  // One polite region for the whole journey. It changes when the journey reaches a new moment, never with every step.
  const news = stage === "LOOK" && escape.held ? say("Look up!") + " " + oasisText(escape.held, say) + ". " + say("The clock and the storm have stopped. One question for all of us.")
    : stage === "OPEN" ? stillAnswering(escape, now) ? say("Some students have extra time and are still answering.") : say("Answer on your phone. You can change your answer until the question closes.")
      : stage === "RESULT" && escape.result ? beatOutcome(escape.result, say) + " " + rightCountText(escape.result, say) : newsText(escape, now, moving, say);
  return (
    <div className="ce">
      {stage === "LOOK" && escape.held && (
        <div className="gl-card ce-look">
          <h1>{say("Look up!")}</h1>
          <p>{oasisText(escape.held, say)}</p>
        </div>
      )}
      {stop && <SharedQuestion escape={escape} band={band} now={now} serverNow={serverNow} label={oasisText(stop, say)} outcome={escape.result ? beatOutcome(escape.result, say) : ""} />}
      <EscapeRoute place={place} storm={storm} />
      <p className="ce-line">{journeyText(place, storm, say)}</p>
      <p className={"ce-news" + (news ? "" : " is-empty") + (stage ? " sr-only" : "")} role="status">{news}</p>
      <Totals right={escape.right} pushes={escape.pushes}>
        <JourneyClock escape={escape} now={now} />
      </Totals>
      {own && !stop && <RoundStudents own={own} />}
      <JourneyButtons escape={escape} onAddMinute={onAddMinute} onEnd={onEnd} />
    </div>
  );
}

/** The ending on the class screen: how far the class got, its totals, and the three awards. Points come only when the teacher asks. */
export function EscapeEnd({ ending, awards, hideNames, onShowPoints }: {
  ending: Ending; awards: EscapeAward[]; hideNames: boolean; onShowPoints: (() => void) | null;
}) {
  const say = useSay();
  return (
    <div className="ce">
      <h1 className="gl-title">{outcomeText(ending, say)}</h1>
      <EscapeRoute place={ending.place} storm={ending.stormStep} />
      <p className="ce-line">{journeyText(ending.place, ending.stormStep, say)}</p>
      <Totals right={ending.right} pushes={ending.pushes} />
      {awards.length > 0 && (
        <section aria-labelledby="ce-awards" className="ce-awards-box">
          <h2 id="ce-awards" className="gl-sub">{say("How we helped the class")}</h2>
          <ul className="ce-awards">
            {awards.map((a) => (
              <li key={a.key} className="gl-card">
                <span className="ce-chip">{awardTitle(a.key, say)}</span>
                <b dir="auto">{winnersText(a, hideNames, say)}</b>
                <span>{awardFigure(a.key, a.value, say)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {onShowPoints && <div className="gl-row center"><button type="button" className="gl-quiet" onClick={onShowPoints}>{say("Show points")}</button></div>}
    </div>
  );
}

// ---------------------------------------------------------------- the phone

/** The phone's one line about the journey, above the student's own questions. */
export function EscapeStep({ place }: { place: Place }) {
  const say = useSay();
  return <p className="ce-phone-step"><span className="ce-chip">{stepText(place, say)}</span></p>;
}

/** Under a result: the only time a phone brings the caravan up by itself. */
export function EscapePush() {
  const say = useSay();
  return <p className="gl-card ce-push" role="status">{say("That landed a push! The caravan moves a step.")}</p>;
}

/**
 * The phone while the class looks up, and after a shared question: how it went, this student's own answer, and what comes next.
 * {@code finished}: no question of theirs is waiting. {@code label} and {@code outcome}: the same two lines in another journey's words.
 */
export function EscapeStop({ phone, finished = false, label, outcome }: { phone: EscapePhone; finished?: boolean; label?: string; outcome?: string }) {
  const say = useSay();
  if (phone.result) {
    const r = phone.result;
    return (
      <div className="gl-center gl-in">
        <div className={"gl-card op-card " + (r.opens ? "is-right" : "is-miss")} role="status">
          <div className="op-big">{r.opens ? "✓ " : ""}{outcome ?? beatOutcome(r, say)}</div>
          {r.mine && <div>{mineText(r.mine, say)}</div>}
          {r.mine && r.mine.points > 0 && <div className="op-pts">{say("+{n} points", { n: r.mine.points.toLocaleString() })}</div>}
          {r.rightAnswer && !r.mine?.correct && <div className="gl-sub">{say.parts("The answer was {answer}", { answer: <span className="op-right"><MathText text={r.rightAnswer} /></span> })}</div>}
          {r.explanation && <div className="gl-sub"><MathText text={r.explanation} /></div>}
        </div>
        <div className="gl-sub">{r.escaped ? say("Look at the class screen.") : finished ? say("The journey goes on in a moment.") : say("Back to your questions in a moment.")}</div>
      </div>
    );
  }
  if (!phone.held) return null;
  return (
    <div className="gl-center gl-in">
      <div className="gl-card ce-look" role="status">
        <h1>{say("Look up!")}</h1>
        <p>{label ?? oasisText(phone.held, say)}</p>
        <p>{say("The whole class answers one question together. It opens here and on the class screen.")}</p>
      </div>
      {!finished && <div className="gl-sub">{say("Your own question is kept for you.")}</div>}
    </div>
  );
}

/** Above the shared question's answers on a phone: which oasis it is ({@code label} in another journey), and that an answer may change until it closes. */
export function EscapeBeatBar({ phone, answer, serverNow, label }: { phone: EscapePhone; answer: string | null; serverNow: () => number; label?: string }) {
  const say = useSay();
  const now = useNow(serverNow);
  if (!phone.beat) return null;
  return (
    <div className="ce-beat-bar">
      <span className="ce-chip">{label ?? oasisText(phone.beat, say)}</span>
      <p role="status">
        {now > phone.beat.closesAt + 1000 ? say("Your time for this question is up. Look at the class screen: the result comes next.")
          : phone.refused !== null ? (phone.refused ? say.known(phone.refused) : say("Your answer was not taken. Send it once more."))
          : phone.sending ? say("Sending your answer…")
            : phone.yours ? <>✓ {answer ? say.parts("Your answer is in: {answer}.", { answer: <b><MathText text={answer} /></b> }) : say("Your answer is in.")}{" "}{say("You can change it until the question closes.")}</>
              : say("The whole class is answering this one. Talk about it, then answer.")}
      </p>
    </div>
  );
}

/** The phone once the class has escaped while others finish: it must not say that the time ran out. */
export function EscapeThrough({ place }: { place: Place }) {
  const say = useSay();
  return (
    <div className="gl-center gl-in">
      <div className="gl-big" role="status">{say("We got through!")}</div>
      <div className="gl-sub">{stepText(place, say)}</div>
      <div className="gl-sub">{say("Waiting for the class")}<span className="gl-dots" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></div>
    </div>
  );
}

/** A student's own ending: how the class did, their own part, and an award only when it is theirs. No losing screen. */
export function EscapeFinal({ ending, mine, stars = 0 }: { ending: Ending | null; mine: Mine | null; stars?: number }) {
  const say = useSay();
  return (
    <>
      {ending && <p className="gl-big" role="status">{outcomeText(ending, say)}</p>}
      {stars > 0 && <div className="gl-big" role="img" aria-label={say(stars === 1 ? "You earned {n} star" : "You earned {n} stars", { n: stars })}>{"⭐".repeat(Math.min(stars, 10))}</div>}
      {mine && (
        <div className="gl-card ce-mine">
          {mine.awards.map((key) => <p key={key} className="ce-mine-award">{myAwardText(key, say)}</p>)}
          <p>{myPartLines(mine, say).join(" ")}</p>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------- the report

/** What to teach again, and every question the class answered together. {@code stop} and {@code opened}: the two column heads in the journey's own words. */
export function SharedQuestionsReport({ report, questions, stop, opened }: {
  report: EscapeReport; questions: { number: number; text: string }[]; stop: string; opened: string;
}) {
  const say = useSay();
  const textOf = (index: number) => {
    const text = questions.find((q) => q.number === index + 1)?.text ?? "";
    return text.length > 90 ? text.slice(0, 90) + "…" : text;
  };
  return (
    <>
      {report.teach.length > 0 && (
        <div className="ce-teach">
          <h3>{say("Teach again")}</h3>
          <p>{say("Fewer than half of the class's answers were right on these shared questions.")}</p>
          <ul>{report.teach.map((i) => <li key={i}><span className="num">{i + 1}.</span> <span dir="auto">{textOf(i)}</span></li>)}</ul>
        </div>
      )}
      {report.beats.length > 0 && (
        <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-escape-beats">
          <table>
            <caption id="report-escape-beats">{say("The questions the class answered together")}</caption>
            <thead>
              <tr>
                <th scope="col">{say("Question")}</th><th scope="col">{stop}</th><th scope="col" className="num">{say("Right")}</th>
                <th scope="col">{opened}</th><th scope="col">{say("Most common wrong answer")}</th>
              </tr>
            </thead>
            <tbody>
              {report.beats.map((b, i) => (
                <tr key={i}>
                  <th scope="row"><span className="num">{b.index + 1}</span> <span dir="auto">{textOf(b.index)}</span></th>
                  <td>{b.shelter}{b.attempt > 1 ? " · " + say("second try") : ""}</td>
                  <td className="num">{b.right} / {b.answered}</td>
                  <td>{b.opened ? say("Yes") : say("No")}</td>
                  <td dir="auto">{b.topWrong ? b.topWrong + " (" + b.topWrongCount + ")" : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** The report's journey: the class's line, each shared question, what to teach again, the awards and each student's part. */
export function EscapeReportView({ report, questions }: { report: EscapeReport; questions: { number: number; text: string }[] }) {
  const say = useSay();
  const { ending } = report;
  return (
    <section className="ce-report" aria-labelledby="report-escape">
      <h2 id="report-escape">{say("The class escape")}</h2>
      <p>{outcomeText(ending, say)} {journeyText(ending.place, ending.stormStep, say)}.</p>
      <ul className="ce-strip">
        <li className="ce-chip">{say("Right answers")} <b>{ending.right}</b></li>
        <li className="ce-chip">{say("Pushes")} <b>{ending.pushes}</b></li>
        <li className="ce-chip">{say("Time used")} <b>{clock(ending.usedMs)} / {clock(ending.totalMs)}</b></li>
      </ul>
      {report.adds.length > 0 && (
        <p>{report.adds.length === 1 ? say("You added a minute {time} into the round.", { time: clock(report.adds[0]) })
          : say("You added a minute {n} times: {times} into the round.", { n: report.adds.length, times: report.adds.map((ms) => clock(ms)).join(", ") })}</p>
      )}
      <SharedQuestionsReport report={report} questions={questions} stop={say("Oasis")} opened={say("Oasis opened")} />
      {report.awards.length > 0 && (
        <>
          <h3>{say("Awards")}</h3>
          <ul>{ESCAPE_AWARDS.flatMap((key) => report.awards.filter((a) => a.key === key)).map((a) => (
            <li key={a.key}><b>{awardTitle(a.key, say)}</b>: <span dir="auto">{a.names.join(", ")}</span> ({awardFigure(a.key, a.value, say)})</li>
          ))}</ul>
        </>
      )}
      <p className="muted">{say("A push is a cheer for the class, not a mark: it never reaches the gradebook.")}</p>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-escape-students">
        <table>
          <caption id="report-escape-students">{say("Each student's part in the journey")}</caption>
          <thead>
            <tr>
              <th scope="col">{say("Student")}</th><th scope="col" className="num">{say("Pushes landed")}</th>
              <th scope="col" className="num">{say("Shared questions right")}</th><th scope="col">{say("Award")}</th>
            </tr>
          </thead>
          <tbody>
            {report.students.map((s, i) => (
              <tr key={i}>
                <th scope="row" dir="auto">{s.name}</th>
                <td className="num">{s.pushes}</td>
                <td className="num">{s.beatsRight} / {s.beatsAnswered}</td>
                <td>{s.awards.length > 0 ? s.awards.map((k) => awardTitle(k, say)).join(", ") : "–"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
