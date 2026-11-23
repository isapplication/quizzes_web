"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { useMe } from "@/lib/me";
import {
  ANSWER_ROWS,
  emptyQuestion,
  MAX_ANSWER,
  MAX_EXPLANATION,
  MAX_TEXT,
  MIN_ANSWERS,
  problems,
  statusChip,
  statusText,
  toSubmission,
  type StudentQuestion,
  type WrittenQuestion,
} from "@/lib/studentQuestions";

/** A student writes a question for their teacher, and sees what became of the ones they already sent. */
export default function WriteAQuestionPage() {
  return (
    <AppFrame>
      <WriteAQuestion />
    </AppFrame>
  );
}

function WriteAQuestion() {
  const me = useMe();
  const [written, setWritten] = useState<WrittenQuestion>(emptyQuestion);
  const [errors, setErrors] = useState<string[]>([]);
  const [sent, setSent] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [mine, setMine] = useState<StudentQuestion[] | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const summary = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      setMine(await api<StudentQuestion[]>("/api/v1/student-questions/mine"));
      setListError(null);
    } catch (e) {
      setMine([]);
      setListError(e instanceof ApiError ? e.message : "Quizplayo could not load your questions. Please try again.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function change(patch: Partial<WrittenQuestion>) {
    setWritten((was) => ({ ...was, ...patch }));
    setErrors([]);
    setSent(null);
  }

  function changeAnswer(row: number, text: string) {
    setWritten((was) => ({ ...was, answers: was.answers.map((a, i) => (i === row ? text : a)) }));
    setErrors([]);
    setSent(null);
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const found = problems(written);
    setErrors(found);
    setSent(null);
    if (found.length > 0) {
      summary.current?.focus();
      return;
    }
    setSending(true);
    try {
      await api("/api/v1/student-questions", { method: "POST", body: toSubmission(written) });
      setWritten(emptyQuestion());
      setSent("Sent to your teacher. It is in your list below while they look at it.");
      await load();
    } catch (e) {
      setErrors([e instanceof ApiError ? e.message : "Quizplayo could not send your question. Please try again."]);
      summary.current?.focus();
    } finally {
      setSending(false);
    }
  }

  async function withdraw(question: StudentQuestion) {
    try {
      await api("/api/v1/student-questions/" + question.id, { method: "DELETE" });
      await load();
    } catch (e) {
      setListError(e instanceof ApiError ? e.message : "Quizplayo could not take that question back. Please try again.");
    }
  }

  return (
    <div className="stack" style={{ maxWidth: 620, margin: "0 auto", width: "100%" }}>
      <PageHeader
        title="Write a question"
        description="Write a question for your class. Your teacher reads it, and can put it in a quiz everyone plays."
      />

      {me.classes.length === 0 && (
        <p className="alert alert-warning">
          You are not in a class yet, so only a school admin can see what you send. Ask your teacher to add you to
          their class.
        </p>
      )}

      <form className="card stack" onSubmit={send} aria-labelledby="write-heading">
        <h2 id="write-heading">Your question</h2>

        <div ref={summary} tabIndex={-1} aria-live="assertive">
          {errors.length > 0 && (
            <div className="alert alert-danger" role="alert">
              <strong>Please fix this before sending:</strong>
              <ul style={{ margin: "6px 0 0", paddingInlineStart: 20 }}>
                {errors.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="question-text">Question</label>
          <span id="question-hint" className="muted">Up to {MAX_TEXT} characters. Ask one thing clearly.</span>
          <input
            id="question-text"
            name="text"
            type="text"
            required
            maxLength={MAX_TEXT}
            aria-describedby="question-hint"
            value={written.text}
            onChange={(e) => change({ text: e.target.value })}
          />
        </div>

        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend><strong>Answers</strong></legend>
          <span id="answers-hint" className="muted">
            Write {MIN_ANSWERS} to {ANSWER_ROWS} answers, each up to {MAX_ANSWER} characters, then mark the one that
            is right.
          </span>
          {written.answers.map((answer, row) => (
            <div className="field" key={row}>
              <label htmlFor={"answer-" + row}>
                Answer {row + 1} {row < MIN_ANSWERS ? "(needed)" : "(you can leave this blank)"}
              </label>
              <input
                id={"answer-" + row}
                name={"answer" + row}
                type="text"
                required={row < MIN_ANSWERS}
                maxLength={MAX_ANSWER}
                aria-describedby="answers-hint"
                value={answer}
                onChange={(e) => changeAnswer(row, e.target.value)}
              />
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                <input
                  id={"right-" + row}
                  type="radio"
                  name="right-answer"
                  checked={written.correctRow === row}
                  disabled={answer.trim() === ""}
                  onChange={() => change({ correctRow: row })}
                />
                <label htmlFor={"right-" + row} className="muted">This answer is the right one</label>
              </span>
            </div>
          ))}
        </fieldset>

        <div className="field">
          <label htmlFor="question-explanation">Why is it right? (you can leave this blank)</label>
          <span id="explanation-hint" className="muted">
            Up to {MAX_EXPLANATION} characters. Everyone sees this after they answer.
          </span>
          <textarea
            id="question-explanation"
            name="explanation"
            rows={2}
            maxLength={MAX_EXPLANATION}
            aria-describedby="explanation-hint"
            value={written.explanation}
            onChange={(e) => change({ explanation: e.target.value })}
          />
        </div>

        <button className="btn btn-primary" type="submit" disabled={sending}>
          {sending ? "Sending…" : "Send to my teacher"}
        </button>
        <div role="status" aria-live="polite">
          {sent && <span className="alert alert-success" style={{ display: "block" }}>{sent}</span>}
        </div>
      </form>

      <section className="stack">
        <h2>Questions I sent</h2>
        {listError && <div className="alert alert-danger" role="alert">{listError}</div>}
        {!mine && <LoadingState rows={2} label="Loading your questions" />}
        {mine && mine.length === 0 && (
          <EmptyState title="Nothing sent yet">Your questions appear here once you send them.</EmptyState>
        )}
        {mine && mine.length > 0 && (
          <ul className="result-list">
            {mine.map((question) => (
              <li key={question.id} className="card">
                <div className="stack" style={{ width: "100%" }}>
                  <div>
                    <span className={statusChip(question.status)}>{statusText(question)}</span>
                    <p style={{ margin: "6px 0 0" }}><strong>{question.text}</strong></p>
                    <p className="muted" style={{ margin: 0 }}>
                      Right answer: {question.choices[question.correctIndex] ?? "—"}
                    </p>
                  </div>
                  {question.status === "PENDING" && (
                    <button type="button" className="btn btn-light" onClick={() => withdraw(question)}>
                      Take it back
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
