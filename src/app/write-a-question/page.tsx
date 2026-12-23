"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { FloatingInput, FloatingTextarea } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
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
  const say = useSay();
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
      setListError(e instanceof ApiError ? e.message : "IS Quiz could not load your questions. Please try again.");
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
    const found = problems(written, say);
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
      setErrors([e instanceof ApiError ? say.known(e.message) : say("IS Quiz could not send your question. Please try again.")]);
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
      setListError(e instanceof ApiError ? e.message : "IS Quiz could not take that question back. Please try again.");
    }
  }

  return (
    <div className="stack pub-write">
      <PageHeader
        title={say("Write a question")}
        description={say("Write a question for your class. Your teacher reads it, and can put it in a quiz everyone plays.")}
      />

      {me.classes.length === 0 && (
        <p className="alert alert-warning">{say("You are not in a class yet, so only a school admin can see what you send. Ask your teacher to add you to their class.")}</p>
      )}

      <form className="card stack" onSubmit={send} aria-labelledby="write-heading">
        <h2 id="write-heading">{say("Your question")}</h2>

        <div ref={summary} tabIndex={-1} aria-live="assertive">
          {errors.length > 0 && (
            <div className="alert alert-danger" role="alert">
              <strong>{say("Please fix this before sending:")}</strong>
              <ul className="pub-error-list">
                {errors.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="field">
          <FloatingInput id="question-text" label={say("Question")} name="text" type="text" required
                         maxLength={MAX_TEXT} aria-describedby="question-hint" value={written.text}
                         onChange={(e) => change({ text: e.target.value })} />
          <span id="question-hint" className="muted">{say("Up to {max_text} characters. Ask one thing clearly.", { max_text: MAX_TEXT })}</span>
        </div>

        <fieldset className="stack pub-fieldset">
          <legend><strong>{say("Your answers")}</strong></legend>
          <span id="answers-hint" className="muted">{say("Write {min_answers} to {answer_rows} answers, each up to {max_answer} characters, then mark the one that is right.", { min_answers: MIN_ANSWERS, answer_rows: ANSWER_ROWS, max_answer: MAX_ANSWER })}</span>
          {written.answers.map((answer, row) => (
            <div className="field" key={row}>
              <label htmlFor={"answer-" + row}>
                {say(row < MIN_ANSWERS ? "Answer {n} (needed)" : "Answer {n} (you can leave this blank)", { n: row + 1 })}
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
              <span className="pub-right-pick">
                <input
                  id={"right-" + row}
                  type="radio"
                  name="right-answer"
                  checked={written.correctRow === row}
                  disabled={answer.trim() === ""}
                  onChange={() => change({ correctRow: row })}
                />
                <label htmlFor={"right-" + row} className="muted">{say("This answer is the right one")}</label>
              </span>
            </div>
          ))}
        </fieldset>

        <div className="field">
          <FloatingTextarea id="question-explanation" label={say("Why is it right? (you can leave this blank)")}
                            name="explanation" rows={2} maxLength={MAX_EXPLANATION}
                            aria-describedby="explanation-hint" value={written.explanation}
                            onChange={(e) => change({ explanation: e.target.value })} />
          <span id="explanation-hint" className="muted">{say("Up to {max_explanation} characters. Everyone sees this after they answer.", { max_explanation: MAX_EXPLANATION })}</span>
        </div>

        <button className="btn btn-primary" type="submit" disabled={sending}>
          {sending ? say("Sending…") : say("Send to my teacher")}
        </button>
        <div role="status" aria-live="polite">
          {sent && <span className="alert alert-success">{sent}</span>}
        </div>
      </form>

      <section className="stack">
        <h2>{say("Questions I sent")}</h2>
        {listError && <div className="alert alert-danger" role="alert">{listError}</div>}
        {!mine && <LoadingState rows={2} label={say("Loading your questions")} />}
        {mine && mine.length === 0 && (
          <EmptyState title={say("Nothing sent yet")}>{say("Your questions appear here once you send them.")}</EmptyState>
        )}
        {mine && mine.length > 0 && (
          <ul className="result-list">
            {mine.map((question) => (
              <li key={question.id} className="card">
                <div className="stack pub-grow">
                  <div>
                    <span className={statusChip(question.status)}>{statusText(question, say)}</span>
                    <p className="pub-q-text"><strong><bdi>{question.text}</bdi></strong></p>
                    <p className="muted">{say("Right answer: {correctIndex}", { correctIndex: question.choices[question.correctIndex] ?? "—" })}
                    </p>
                  </div>
                  {question.status === "PENDING" && (
                    <button type="button" className="btn btn-light" onClick={() => withdraw(question)}>{say("Take it back")}</button>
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
