"use client";

import { Check, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { MathText } from "@/components/MathText";
import { api, ApiError } from "@/lib/api";
import { keyText } from "@/lib/questionTypes";
import { isoDay } from "@/lib/reports";
import { dueDays, endOfDay, lastAnsweredText, revisionAddress, type RevisionLook, type RevisionTopic, sendProblem, type SentNow, whoText } from "@/lib/revision";
import { useSay } from "@/lib/say";

/** As long as the slide in revision.css, so the panel is there until it is out of sight. */
const SLIDE_MS = 220;

/**
 * What a teacher looks at before a revision goes out: who gets it, its questions (untick one to leave it out), the day it
 * is due, and a try of their own. It slides in from the right; Esc, its button and a press outside close it.
 */
export function RevisionPanel({ topic, onSent, onOutOfDate, onClosed }: {
  topic: RevisionTopic;
  onSent: (now: SentNow) => void;
  /** The list behind no longer fits: somebody else sent it, or nobody needs it any more. */
  onOutOfDate: () => void;
  onClosed: () => void;
}) {
  const say = useSay();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [look, setLook] = useState<RevisionLook | null>(null);
  const [notLoaded, setNotLoaded] = useState<string | null>(null);
  const [leftOut, setLeftOut] = useState<ReadonlySet<string>>(new Set());
  const { tomorrow, monday } = dueDays();
  const [day, setDay] = useState(tomorrow);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<"sending" | "opening" | null>(null);
  /** Known at once, unlike {@code busy}, so the second press of a quick double press does nothing. */
  const pressed = useRef(false);

  const load = useCallback(() => {
    setNotLoaded(null);
    api<RevisionLook>(revisionAddress(topic)).then(setLook)
      .catch((e: unknown) => {
        setNotLoaded(e instanceof ApiError && e.status < 500 ? e.message : say("IS Quiz could not load the questions. Check your connection and try again."));
        if (e instanceof ApiError && e.status === 409) onOutOfDate();
      });
    // Once, when it opens; the list behind may be read again meanwhile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(load, [load]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (!d.open) d.showModal();
    // Click-outside closes it where the browser has no closedby (Safari): pressed and released on the backdrop.
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const outside = (e: PointerEvent) => {
      const r = d.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    const down = (e: PointerEvent) => { pressedOutside = outside(e); };
    const up = (e: PointerEvent) => { if (pressedOutside && outside(e)) d.close(); };
    d.addEventListener("pointerdown", down);
    d.addEventListener("pointerup", up);
    return () => { d.removeEventListener("pointerdown", down); d.removeEventListener("pointerup", up); };
  }, []);

  const ticked = look?.questions.map((q) => q.questionId).filter((q) => !leftOut.has(q)) ?? [];

  function tick(question: string, on: boolean) {
    const next = new Set(leftOut);
    if (on) next.delete(question);
    else next.add(question);
    setLeftOut(next);
    setProblem(null);
  }

  function failed(e: unknown, words: string) {
    setProblem(e instanceof ApiError && e.status < 500 ? e.message : words);
    if (e instanceof ApiError && e.status === 409) onOutOfDate();
  }

  async function send() {
    if (pressed.current || !look) return;
    const stop = sendProblem(ticked.length, day);
    setProblem(stop && say(stop));
    if (stop) return;
    pressed.current = true;
    setBusy("sending");
    try {
      // Only to the students shown here, even when more of the class need it by now.
      const now = await api<SentNow>(revisionAddress(topic), { method: "POST", body: {
        questions: ticked, students: look.students.map((s) => s.id), dueAt: endOfDay(day).toISOString() } });
      dialog.current?.close();
      onSent(now);
    } catch (e) {
      failed(e, say("IS Quiz could not send the revision. Please try again. Nobody will get it twice."));
    }
    pressed.current = false;
    setBusy(null);
  }

  async function tryIt() {
    if (pressed.current || !look) return;
    setProblem(ticked.length === 0 ? say("Tick at least one question to try.") : null);
    if (ticked.length === 0) return;
    // Opened before the link is made: a browser blocks a tab that opens later than the press.
    const tab = window.open("about:blank", "_blank");
    if (!tab) { setProblem(say("Your browser blocked the new tab. Allow pop-ups for this site, then press Try it yourself again.")); return; }
    pressed.current = true;
    setBusy("opening");
    try {
      const made = await api<{ code: string }>(revisionAddress(topic) + "/try", { method: "POST", body: { questions: ticked } });
      tab.location.href = "/a/" + made.code;
    } catch (e) {
      tab.close();
      failed(e, say("IS Quiz could not open your try. Please try again."));
    }
    pressed.current = false;
    setBusy(null);
  }

  const who = look ? { students: look.students.length, studentName: look.students[0]?.name } : topic;
  const lastAnswered = lastAnsweredText(topic, say);
  return (
    <dialog ref={dialog} className="rev-panel" aria-labelledby={id + "-title"} onClose={() => setTimeout(onClosed, SLIDE_MS)}
            {...({ closedby: "any" } as Record<string, string>)}>
      <header className="rev-panel-head">
        <div>
          <h2 id={id + "-title"}><bdi>{topic.title}</bdi></h2>
          <p className="muted"><bdi>{topic.className}</bdi>{lastAnswered && " · " + lastAnswered}</p>
        </div>
        <button type="button" className="btn btn-ghost btn-icon" aria-label={say("Close")} onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button>
      </header>

      <div className="rev-panel-body">
        {notLoaded && (
          <div className="alert alert-danger" role="alert">
            <p>{say.known(notLoaded)}</p>
            <button type="button" className="btn btn-light" onClick={load}>{say("Try again")}</button>
          </div>
        )}
        {!look && !notLoaded && (
          <div role="status">
            <span className="sr-only">{say("Loading the questions")}</span>
            {[45, 90, 75, 85, 60].map((width) => <span key={width} className="rev-wait" style={{ inlineSize: width + "%" }} />)}
          </div>
        )}
        {look && (
          <>
            <section aria-labelledby={id + "-who"}>
              <h3 id={id + "-who"}>{say("Who gets it")} <span>{look.students.length === 1 ? say("1 student") : say("{n} students", { n: look.students.length })}</span></h3>
              <ul className="rev-who" role="list">
                {look.students.map((s) => (
                  <li key={s.id}><bdi>{s.name}</bdi><span>{say("{n} of {total} right", { n: s.right, total: s.answered })}</span></li>
                ))}
              </ul>
            </section>

            <section aria-labelledby={id + "-questions"}>
              <h3 id={id + "-questions"}>{say("Questions")} <span>{say("{n} of {total} ticked", { n: ticked.length, total: look.questions.length })}</span></h3>
              <p className="muted">{say("Most missed first. Untick one to leave it out; press it to see the answers.")}</p>
              <ul className="rev-questions" role="list">
                {look.questions.map((q) => (
                  <Question key={q.questionId} q={q} isTicked={!leftOut.has(q.questionId)} onTick={(on) => tick(q.questionId, on)} />
                ))}
              </ul>
            </section>

            <section aria-labelledby={id + "-due"}>
              <h3 id={id + "-due"}>{say("Due")}</h3>
              <div className="rev-due">
                <button type="button" className="btn btn-light" aria-pressed={day === tomorrow} onClick={() => { setDay(tomorrow); setProblem(null); }}>{say("Tomorrow")}</button>
                {monday && <button type="button" className="btn btn-light" aria-pressed={day === monday} onClick={() => { setDay(monday); setProblem(null); }}>{say("Monday")}</button>}
                <input type="date" value={day} min={isoDay(new Date())} aria-label={say("The day it is due")} onChange={(e) => { setDay(e.target.value); setProblem(null); }} />
              </div>
            </section>
          </>
        )}
      </div>

      <footer className="rev-panel-foot">
        {problem && <div className="alert alert-danger" role="alert">{say.known(problem)}</div>}
        <div className="rev-panel-actions">
          <button type="button" className="btn btn-light" aria-disabled={!look || busy !== null} aria-describedby={id + "-try"} onClick={tryIt}>{say("Try it yourself")}</button>
          <button type="button" className="btn btn-primary" aria-disabled={!look || busy !== null} onClick={send}>
            {busy === "sending" ? say("Sending…") : say("Send to {who}", { who: whoText(who, say) })}
          </button>
        </div>
        <p className="muted" id={id + "-try"}>{say("Your own try opens in a new tab. Only you see it, and it counts for nobody.")}</p>
      </footer>
    </dialog>
  );
}

/** One question with its tick; pressing it shows its answers and how many students chose each. */
function Question({ q, isTicked, onTick }: { q: RevisionLook["questions"][number]; isTicked: boolean; onTick: (on: boolean) => void }) {
  const say = useSay();
  const right = q.correctIndexes ?? (q.correctIndex >= 0 ? [q.correctIndex] : []);
  // Older answers may be kept as right or wrong only: then nothing says what was chosen, and a row of zeros would mislead.
  const knowsChoices = q.counts.some((count) => count > 0);
  const answer = q.choices.length === 0 ? keyText(q.type ?? "QUIZ", q.key, q.choices, right, undefined, say) : null;
  const line = (
    <span className="rev-q-line">
      <span className="rev-q-text"><MathText text={q.text} /></span>
      <span className="chip">{say("{n} of {total} right", { n: q.correct ?? 0, total: q.answered })}</span>
    </span>
  );
  return (
    <li className={"rev-q" + (isTicked ? "" : " is-out")}>
      <label className="rev-q-tick">
        <input type="checkbox" checked={isTicked} onChange={(e) => onTick(e.target.checked)} />
        <span className="sr-only">{say("Include: {question}", { question: q.text })}</span>
      </label>
      {q.choices.length === 0 && !answer ? <div className="rev-q-words">{line}</div> : (
        <details className="rev-q-words">
          <summary>{line}</summary>
          {answer && <p>{say.parts("The answer: {answer}", { answer: <strong><MathText text={answer} /></strong> })}</p>}
          {q.choices.length > 0 && (
            <ul role="list">
              {q.choices.map((choice, i) => (
                <li key={i} className={right.includes(i) ? "is-right" : undefined}>
                  <span>{right.includes(i) && <><Check aria-hidden="true" /><span className="sr-only">{say("right answer")}: </span></>}<MathText text={choice} /></span>
                  {knowsChoices && <span>{q.counts[i] ?? 0}</span>}
                </li>
              ))}
            </ul>
          )}
        </details>
      )}
    </li>
  );
}
