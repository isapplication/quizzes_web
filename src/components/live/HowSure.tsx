"use client";

import type { CSSProperties } from "react";
import { useSay } from "@/lib/say";
import {
  type Call, type Climb, type ClimbReport, calibrationText, heightPercent, type HostVotes, LEVELS, type Level, levelName, moveText, type PlayerVote, readyText,
  stakesText, stepText, votedText,
} from "@/lib/howSure";
import { MathText } from "@/components/MathText";
import "@/theme/how-sure.css";

/*
 * "How sure are we?": the mountain every team climbs, who has voted, what each team called, and the phone's vote. The game
 * server decides every call and every step (libs/scoring/HowSure.java); these only draw what it says. A team is a colour, a
 * pattern, a letter and its name, and each step is a number too, so colour and height are never the only sign.
 */

const initial = (name: string) => (name.trim().charAt(0) || "?").toUpperCase();
const slot = (team: number) => "hs-t" + (((team - 1) % 6) + 1);

export function HsMark({ team, name }: { team: number; name: string }) {
  return <span className={"hs-mark " + slot(team)} aria-hidden="true"><b>{initial(name)}</b></span>;
}

/** Every team's lane up the mountain, or only one team's (a phone). */
export function HowSureMountain({ climb, only }: { climb: Climb; only?: number }) {
  const say = useSay();
  const teams = only ? climb.teams.filter((t) => t.team === only) : climb.teams;
  return (
    <div className="hs-mountain">
      <p className="hs-text" role="status">
        {climb.reached ? say("A team reached the summit!") : say("Climb to step {summit} to reach the summit", { summit: climb.summit })}
      </p>
      <ol className="hs-lanes" aria-label={say("Teams on the mountain")}>
        {teams.map((t) => (
          <li key={t.team} className={"gl-card hs-lane " + slot(t.team) + (t.pos >= climb.summit ? " is-summit" : "")}
              style={{ "--up": heightPercent(t.pos, climb.summit) + "%" } as CSSProperties}>
            <HsMark team={t.team} name={t.name} />
            <div className="hs-info">
              <span className="hs-name" dir="auto">{t.name}</span>
              <span className="hs-step">{stepText(t.pos, climb.summit, say)}</span>
            </div>
            <span className="hs-track" aria-hidden="true">
              <i className="hs-fill" />
              <span className="hs-flag">⚑</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** On the classroom screen while a question is open: how many of each team have voted and said how sure. Never which answer. */
export function HowSureProgress({ votes }: { votes: HostVotes }) {
  const say = useSay();
  if (votes.teams.length === 0) return null;
  return (
    <ul className="hs-progress" aria-label={say("Teams voting")}>
      {votes.teams.map((t) => (
        <li key={t.team} className={"hs-chip " + slot(t.team) + (t.tied ? " is-tied" : "")}>
          <span dir="auto">{t.name}</span>
          <span>{votedText(t.voted, t.members, say)}</span>
          <span>· {readyText(t.ready, t.members, say)}</span>
          {t.tied && <span>· {say("tied")}</span>}
        </li>
      ))}
    </ul>
  );
}

/** What each team called on the question that just closed, and how far it moved. */
export function HowSureCalls({ climb, choices, eligible = false }: { climb: Climb; choices?: string[]; eligible?: boolean }) {
  const say = useSay();
  if (!climb.scored || climb.calls.length === 0) {
    // A question that can move a team, seen again after the screen was reloaded, has lost its calls: say nothing false.
    if (eligible) return null;
    return <p className="hs-text" role="status">{say("This question moves no team: it was answered the usual way.")}</p>;
  }
  return (
    <ul className="hs-calls" aria-label={say("What each team called")}>
      {climb.calls.map((c) => <CallCard key={c.team} call={c} choices={choices} />)}
    </ul>
  );
}

function CallCard({ call, choices }: { call: Call; choices?: string[] }) {
  const say = useSay();
  const kind = call.pass ? "is-pass" : call.right ? "is-right" : "is-wrong";
  return (
    <li className={"gl-card hs-call " + slot(call.team) + " " + kind}>
      <span className="row" style={{ gap: 8, alignItems: "center" }}>
        <HsMark team={call.team} name={call.name} />
        <span className="hs-name" dir="auto">{call.name}</span>
      </span>
      {!call.pass && choices && call.choice >= 0 && choices[call.choice] !== undefined && (
        <span>{say("Chose: {answer}", { answer: choices[call.choice] })}</span>
      )}
      <span className="hs-moved">{moveText(call, say)}</span>
      {call.split && !call.pass && (
        <span className="hs-split">
          {say("The team was split: {n} of {m} voted for another answer", { n: Math.max(0, call.voters - (call.counts[call.choice] ?? 0)), m: call.voters })}
        </span>
      )}
    </li>
  );
}

/** A phone: the team's answers with how many teammates chose each, then Maybe, Yes or Totally. */
export function HowSureVote({ choices, vote, onVote, onLevel, text }: {
  choices: string[]; vote: PlayerVote | null; onVote: (i: number) => void; onLevel: (l: Level) => void; text?: string;
}) {
  const say = useSay();
  const mine = vote?.mine ?? -1;
  const level = vote?.level ?? null;
  return (
    <div className="hs-vote">
      {text && <p className="gl-sub" role="status">{text}</p>}
      <p className="gl-sub" role="status">
        {vote ? votedText(vote.voted, vote.members, say) : say("Vote for your team's answer. You can change it until the team locks.")}
      </p>
      {vote?.extended && (
        <p className="hs-notice" role="status">
          {vote.tied ? say("Your team is tied. You have a few more seconds to agree, or the team passes.") : say("A few more seconds to settle it.")}
        </p>
      )}
      <ul className="hs-answers" aria-label={say("Answers")}>
        {choices.map((c, i) => {
          const n = vote?.counts[i] ?? 0;
          return (
            <li key={i}>
              <button type="button" className="gl-card hs-answer" aria-pressed={mine === i} onClick={() => onVote(i)}>
                <b aria-hidden="true">{mine === i ? "✓" : String.fromCharCode(65 + i)}</b>
                <span><MathText text={c} /></span>
                <span className="hs-count">
                  <span className="hs-dots" aria-hidden="true">{Array.from({ length: Math.min(n, 8) }, (_, k) => <i key={k} />)}</span>
                  <span>{n}</span>
                  <span className="sr-only">{n === 1 ? say("teammate chose this") : say("teammates chose this")}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {mine >= 0 && (
        <>
          <p className="gl-sub" role="status">{say("How sure should the team be?")} {vote ? readyText(vote.ready, vote.members, say) : ""}</p>
          <ul className="hs-levels" aria-label={say("How sure")}>
            {LEVELS.map((l) => (
              <li key={l}>
                <button type="button" className="gl-card hs-level" aria-pressed={level === l} onClick={() => onLevel(l)}>
                  <b>{level === l ? "✓ " : ""}{levelName(l, say)}</b>
                  <span>{stakesText(l, say)}</span>
                </button>
              </li>
            ))}
          </ul>
          {level && <p className="hs-wait" role="status">{say("You said {level}. Waiting for the team and the lock.", { level: levelName(level, say) })}</p>}
        </>
      )}
    </div>
  );
}

/** The teacher's report: where each team ended, how sure it was, and the questions worth teaching again. */
export function HowSureReport({ report, questions }: { report: ClimbReport; questions: { number: number; text: string }[] }) {
  const say = useSay();
  const worth = report.teach.map((i) => questions.find((q) => q.number === i + 1)).filter((q): q is { number: number; text: string } => !!q);
  return (
    <section className="stack con-stack-sm" aria-labelledby="report-sure-teams">
      <h2 id="report-sure-teams">{say("How sure each team was")}</h2>
      <ul>
        {report.calibration.map((c) => <li key={c.team}>{calibrationText(c, say)}</li>)}
      </ul>
      {report.splits > 0 && (
        <p className="muted">{say(report.splits === 1 ? "Teammates split their votes on {n} team call." : "Teammates split their votes on {n} team calls.", { n: report.splits })}</p>
      )}
      {worth.length > 0 ? (
        <>
          <p className="muted">{say("Many teams were sure and wrong on these. They are worth teaching again.")}</p>
          <ul>
            {worth.map((q) => <li key={q.number}><strong>{say("Question {number}", { number: q.number })}</strong>: {q.text}</li>)}
          </ul>
        </>
      ) : <p className="muted">{say("No question had many teams who were sure and wrong.")}</p>}
    </section>
  );
}
