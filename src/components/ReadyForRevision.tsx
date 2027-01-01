"use client";

import "@/theme/revision.css";
import { CircleCheck, Send } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { RevisionPanel } from "@/components/RevisionPanel";
import { toast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { REVISION_HELP } from "@/lib/howToPlay";
import { dayText, lastAnsweredText, lineKey, type RevisionTopic, type RevisionTopics, type SentNow, whoText, withSent } from "@/lib/revision";
import { useSay } from "@/lib/say";

/** Placeholders only when the list takes longer than this, so a quick one never flashes them. */
const PLACEHOLDERS_AFTER_MS = 300;

/**
 * The topics whose students need more practice, each one press from a revision the teacher looks at and sends. With
 * {@code classCode} only that class's, without naming the class on every line. With nothing to revise there is no card.
 */
export function ReadyForRevision({ classCode }: { classCode?: string }) {
  const say = useSay();
  const titleId = useId();
  const [list, setList] = useState<RevisionTopics | null>(null);
  const [failed, setFailed] = useState(false);
  const [slow, setSlow] = useState(false);
  const [allShown, setAllShown] = useState(false);
  const [open, setOpen] = useState<RevisionTopic | null>(null);
  const [justSent, setJustSent] = useState<string | null>(null);
  const latest = useRef(0);

  const load = useCallback((quietly = false) => {
    const mine = ++latest.current;
    if (!quietly) { setList(null); setFailed(false); }
    api<RevisionTopics>(classCode ? "/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/revision" : "/api/v1/reports/me/revision")
      .then((got) => { if (mine === latest.current) setList(got); })
      .catch(() => { if (mine === latest.current && !quietly) setFailed(true); });
  }, [classCode]);
  useEffect(() => {
    setAllShown(false);
    load();
    return () => { latest.current++; };
  }, [load]);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), PLACEHOLDERS_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  // The button the panel was opened with is gone once the revision is sent: its line says so, and takes the focus.
  useEffect(() => { if (justSent) document.getElementById(titleId + justSent)?.focus(); }, [justSent, titleId]);

  function sent(topic: RevisionTopic, now: SentNow) {
    setList((before) => before && { ...before, topics: withSent(before.topics, topic, now) });
    setJustSent(now.assignmentId);
    const words = { who: whoText({ ...topic, students: now.students }, say), day: now.dueAt ? dayText(new Date(now.dueAt), say) : "" };
    if (now.already) toast(now.dueAt ? say("Already sent, due {day}.", words) : say("Already sent."));
    else toast(now.students === 1 ? say("Revision sent to {who}, due {day}.", words)
      : say("Revision sent to {who} in {className}, due {day}.", { ...words, className: topic.className }));
    load(true);
  }

  // An open panel stays, with what it has to say, even when the last topic has just gone from the list.
  if (list ? list.topics.length === 0 && !open : !failed && !slow) return null;
  const shown = list && (allShown ? list.topics : list.topics.slice(0, list.firstShown));

  return (
    <section className={"card rev" + (classCode ? " rev-one-class" : "")} aria-labelledby={titleId}>
      <div className="rev-head">
        <h2 id={titleId}>{say("Ready for revision")}</h2>
        <p className="muted">{say("Topics where students need more practice, from the last {n} days. Nothing is sent until you send it.", { n: list?.days ?? 14 })}</p>
      </div>
      {failed && (
        <div className="rev-problem" role="alert">
          <p>{say("IS Quiz could not look for topics to revise. Your quizzes and reports are not affected.")}</p>
          <button type="button" className="btn btn-light" onClick={() => load()}>{say("Try again")}</button>
        </div>
      )}
      {!list && !failed && (
        <>
          {[70, 45, 55].map((width) => (
            <div key={width} className="rev-row" aria-hidden="true"><span className="rev-wait" style={{ inlineSize: width + "%" }} /></div>
          ))}
          <p className="sr-only" role="status">{say("Looking for topics to revise")}</p>
        </>
      )}
      {shown && (
        <ul className="rev-list" role="list">
          {shown.map((t) => (
            <li key={lineKey(t)} className="rev-row">
              {!classCode && <span className="rev-class"><bdi>{t.className}</bdi></span>}
              <span className="rev-words">
                <span className="rev-topic"><bdi>{t.title}</bdi></span>
                <span className="muted">
                  <bdi>{whoText(t, say)}</bdi>
                  {[!t.sent && t.percentRight != null ? say("{percentRight}% right", { percentRight: t.percentRight }) : null, lastAnsweredText(t, say)]
                    .filter(Boolean).map((words) => " · " + words)}
                </span>
              </span>
              {t.sent ? <SentState id={titleId + t.sent.assignmentId} topic={t} sent={t.sent} /> : (
                <button type="button" className="btn btn-light" onClick={(e) => {
                  e.currentTarget.focus(); // Safari does not focus a pressed button, and the panel gives the focus back to what had it
                  setJustSent(null);
                  setOpen(t);
                }}>
                  {say("Look and send")}<span className="sr-only">: {t.title}, {t.className}</span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {list && shown && shown.length < list.topics.length && (
        <div className="rev-more">
          <button type="button" className="btn btn-ghost" onClick={() => setAllShown(true)}>{say("Show all {n}", { n: list.topics.length })}</button>
        </div>
      )}
      {list && (
        <details className="rev-foot">
          <summary>{say("How this works")}</summary>
          <ol>{REVISION_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ol>
        </details>
      )}
      {open && (
        <RevisionPanel key={lineKey(open)} topic={open} onSent={(now) => sent(open, now)} onOutOfDate={() => load(true)}
                       onClosed={() => setOpen((now) => (now === open ? null : now))} />
      )}
    </section>
  );
}

/** How a sent revision is going: how many are done and, from the first one on, the same questions before and after. */
function SentState({ id, topic, sent }: { id: string; topic: RevisionTopic; sent: NonNullable<RevisionTopic["sent"]> }) {
  const say = useSay();
  const allDone = sent.students > 0 && sent.done >= sent.students;
  return (
    <span className="rev-state" id={id} tabIndex={-1}>
      <span className={"rev-sent" + (allDone ? " is-done" : "")}>
        {allDone ? <CircleCheck aria-hidden="true" /> : <Send aria-hidden="true" />}
        {say("Sent, {done} of {total} done", { done: sent.done, total: sent.students })}
      </span>
      {sent.percentBefore != null && sent.percentAfter != null && (
        <strong>{say("From {before}% to {after}% right", { before: sent.percentBefore, after: sent.percentAfter })}</strong>
      )}
      {sent.mayOpen && (
        <Link href={"/teacher/assignments/" + sent.assignmentId}>{say("Results")}<span className="sr-only">{" "}{say("of {title}", { title: topic.title })}</span></Link>
      )}
    </span>
  );
}
