"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useSay } from "@/lib/say";
import { type HostQa, type PlayerQa, QA_MAX, QA_MIN, qaVisible, votesText } from "@/lib/classQuestions";

/**
 * Class questions (gap run row 9). Players: a Questions button in the game bar opens a dialog to ask the teacher and to
 * vote for the questions the teacher has shown. Host: a panel to turn questions on and off, read and approve waiting
 * questions (each stays covered until Read, since the class sees this screen), mark shown ones answered, or remove them.
 */

export interface QaAck {
  accepted: boolean;
  message: string | null;
  /** Changes with every acknowledgement, so the same message twice still updates. */
  at: number;
}

export function PlayerQuestions({ qa, ack, onAsk, onVote }: {
  qa: PlayerQa | null;
  ack: QaAck | null;
  onAsk: (text: string) => void;
  onVote: (id: string) => void;
}) {
  const say = useSay();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ack) return;
    setBusy(false);
    if (ack.accepted) setText("");
  }, [ack]);

  if (!qaVisible(qa) || !qa) return null;
  const count = qa.questions.filter((q) => !q.answered).length;
  const canAsk = qa.open && qa.left > 0;
  const length = text.trim().length;

  return (
    <>
      <button type="button" className="gl-quiet qa-open" onClick={() => {
        dialog.current?.showModal();
        // React keeps autoFocus out of the HTML, so the dialog can't find it: the box to type in gets focus here.
        field.current?.focus();
      }}>{say("Questions")}{count > 0 && <span className="qa-count"> {count}<span className="sr-only">{" "}{say("on the list")}</span></span>}
      </button>
      {/* closedby="any": a tap outside also closes it where supported; Esc and the back gesture close it everywhere. */}
      <dialog ref={dialog} className="qa-dialog" aria-labelledby={id + "-title"} {...({ closedby: "any" } as object)}>
        <div className="qa-head">
          <h1 id={id + "-title"} className="qa-title">{say("Questions for your teacher")}</h1>
          <form method="dialog"><button className="btn btn-light" aria-label={say("Close questions")}>{say("Close")}</button></form>
        </div>
        {canAsk ? (
          <form className="stack qa-ask" onSubmit={(e) => {
            e.preventDefault();
            if (length < QA_MIN || busy) return;
            setBusy(true);
            onAsk(text);
          }}>
            <label htmlFor={id + "-text"}>{say("Ask a question")}</label>
            <textarea ref={field} id={id + "-text"} rows={2} maxLength={QA_MAX} value={text} onChange={(e) => setText(e.target.value)}
                      aria-describedby={id + "-hint"} />
            <span id={id + "-hint"} className="hint">{say("Your teacher reads it first. The class sees it without your name. {left} left · {n}/{qa_max}", { left: qa.left, n: text.length, qa_max: QA_MAX })}
            </span>
            <button type="submit" className="btn btn-primary" disabled={busy || length < QA_MIN}>{busy ? say("Sending…") : say("Send")}</button>
          </form>
        ) : (
          <p className="hint">{qa.open ? say("You've sent the most questions for this game.") : say("Your teacher isn't taking new questions right now.")}</p>
        )}
        <p className="qa-said" role="status">{ack ? (ack.accepted ? say("Sent. The class sees it once your teacher shows it.") : ack.message && say.known(ack.message)) : ""}</p>
        {qa.waiting.length > 0 && (
          <section aria-labelledby={id + "-waiting"}>
            <h2 id={id + "-waiting"} className="qa-sub">{say("Waiting for your teacher")}</h2>
            <ul className="qa-list">
              {qa.waiting.map((q) => <li key={q.id} className="qa-item qa-waiting"><bdi>{q.text}</bdi></li>)}
            </ul>
          </section>
        )}
        <section aria-labelledby={id + "-class"}>
          <h2 id={id + "-class"} className="qa-sub">{say("The class's questions")}</h2>
          {qa.questions.length === 0 ? <p className="hint">{say("None yet. Vote for the ones you want answered once they show here.")}</p> : (
            <ol className="qa-list">
              {qa.questions.map((q) => (
                <li key={q.id} className={"qa-item" + (q.answered ? " answered" : "")}>
                  <span className="qa-text">{q.text}{q.mine && <span className="hint">{" "}{say("(yours)")}</span>}
                    {q.answered && <span className="hint">{" "}{say("· answered")}</span>}</span>
                  {q.mine ? <span className="qa-votes">{say.known(votesText(q.votes))}</span> : (
                    <button type="button" className={"qa-vote" + (q.voted ? " voted" : "")} aria-pressed={q.voted}
                            aria-label={say(q.votes === 1 ? "Vote for this question, {n} vote" : "Vote for this question, {n} votes", { n: q.votes })} onClick={() => onVote(q.id)}>
                      ▲ {q.votes}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      </dialog>
    </>
  );
}

/** The host's button in the game bar: how many questions wait. */
export function HostQuestionsButton({ qa, open, onToggle }: { qa: HostQa | null; open: boolean; onToggle: () => void }) {
  const say = useSay();
  const waiting = qa?.waiting.length ?? 0;
  return (
    <button type="button" className="gl-quiet" aria-expanded={open} onClick={onToggle}>{say("Class questions")}{waiting > 0 && <>{" "}{say("· {waiting} waiting", { waiting })}</>}
    </button>
  );
}

export function HostQuestions({ qa, onOpen, onApprove, onAnswered, onRemove, onClose }: {
  qa: HostQa | null;
  onOpen: (open: boolean) => void;
  onApprove: (id: string) => void;
  onAnswered: (id: string) => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}) {
  const say = useSay();
  const id = useId();
  const [read, setRead] = useState<string | null>(null);
  const on = qa?.open ?? false;
  const waiting = qa?.waiting ?? [];
  const shown = qa?.shown ?? [];
  return (
    <section className="gl-card qa-panel" aria-labelledby={id + "-title"}>
      <div className="qa-head">
        <h2 id={id + "-title"} className="qa-title">{say("Class questions")}</h2>
        <button type="button" className="gl-quiet" onClick={onClose}>{say("Hide")}</button>
      </div>
      <label className="qa-switch">
        <input type="checkbox" checked={on} onChange={(e) => onOpen(e.target.checked)} />{say("Take questions from the class")}</label>
      <p className="gl-sub qa-note">{say("Students send questions from their devices. Nothing shows to the class until you show it, and names never show.")}</p>
      <h3 className="qa-sub">{say("Waiting ({n})", { n: waiting.length })}</h3>
      {waiting.length === 0 ? <p className="gl-sub">{on ? say("No questions waiting.") : say("Turn questions on to take some.")}</p> : (
        <ul className="qa-list">
          {waiting.map((q, i) => (
            <li key={q.id} className="qa-item">
              {read === q.id ? <span className="qa-text"><bdi>{q.text}</bdi></span>
                : <span className="qa-text qa-covered">{say("Question {n}, covered so the class can't read it yet", { n: i + 1 })}</span>}
              <span className="qa-actions">
                {/* Read and Cover share a place, so a quick second tap on Read never shows or removes a question. */}
                <button type="button" className="gl-quiet" aria-pressed={read === q.id}
                        onClick={() => setRead(read === q.id ? null : q.id)}>{read === q.id ? say("Cover") : say("Read")}</button>
                {read === q.id && (
                  <>
                    <button type="button" className="gl-btn" onClick={() => { onApprove(q.id); setRead(null); }}>{say("Show to class")}</button>
                    <button type="button" className="gl-quiet" onClick={() => { onRemove(q.id); setRead(null); }}>{say("Remove")}</button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      <h3 className="qa-sub">{say("Shown to the class ({n})", { n: shown.length })}</h3>
      {shown.length === 0 ? <p className="gl-sub">{say("None yet.")}</p> : (
        <ol className="qa-list">
          {shown.map((q) => (
            <li key={q.id} className={"qa-item" + (q.answered ? " answered" : "")}>
              <span className="qa-text"><bdi>{q.text}</bdi></span>
              <span className="qa-votes">{say.known(votesText(q.votes))}</span>
              <span className="qa-actions">
                <button type="button" className="gl-quiet" aria-pressed={q.answered} onClick={() => onAnswered(q.id)}>
                  {q.answered ? say("Answered ✓") : say("Mark answered")}
                </button>
                <button type="button" className="gl-quiet" onClick={() => onRemove(q.id)}>{say("Remove")}</button>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
