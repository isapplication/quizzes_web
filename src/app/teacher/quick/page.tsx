"use client";

import { useRouter } from "next/navigation";
import { FloatingInput } from "@/components/ui/FloatingField";
import { useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { useMe } from "@/lib/me";
import { draftBody, EXIT_TICKET_PROMPTS, exitTicketQuestions, quickEditorQuestion, quickProblem, quickTitle } from "@/lib/quickAsk";
import { useSay } from "@/lib/say";
import type { EditorQuestion } from "@/lib/questionTypes";

export default function QuickPage() {
  return (
    <AppFrame>
      <Quick />
    </AppFrame>
  );
}

/**
 * "Ask the class" (gap 15): a quick question or an exit ticket in one click. The quiz is made, published and hosted
 * in one go (the same calls the editor and the host page make), and the teacher lands on the host screen with the PIN.
 * A question with no answer marked right is a poll.
 */
function Quick() {
  const say = useSay();
  const router = useRouter();
  const me = useMe();
  const grade = me?.grade ?? 5;
  const [text, setText] = useState("");
  const [answers, setAnswers] = useState(["", "", "", ""]);
  const [right, setRight] = useState<number[]>([]);
  const [busy, setBusy] = useState<"question" | "ticket" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const problem = quickProblem({ text, answers, right });

  /** Make the quiz, publish it and start a live game of it. */
  async function ask(kind: "question" | "ticket") {
    setBusy(kind);
    setError(null);
    try {
      const title = kind === "ticket" ? "Exit ticket" : quickTitle(text);
      const questions: EditorQuestion[] = kind === "ticket" ? exitTicketQuestions() : [quickEditorQuestion({ text, answers, right })];
      const made = await api<{ quizId: string }>("/api/v1/content/quizzes", { method: "POST", body: { title, subject: "Other", grade } });
      await api("/api/v1/content/quizzes/" + made.quizId + "/draft", { method: "PUT", body: draftBody(title, "Other", grade, questions) });
      await api("/api/v1/content/quizzes/" + made.quizId + "/publish", { method: "POST" });
      // An exit ticket has nothing to win, so it is a Lecture (no scores); a question is a Classic game.
      const game = await api<{ pin: string }>("/api/v1/live/games", {
        method: "POST", body: { quizId: made.quizId, mode: kind === "ticket" ? "LECTURE" : "CLASSIC" },
      });
      router.push("/teacher/host/" + game.pin);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not start it. Check your connection and try again.");
      setBusy(null);
    }
  }

  function toggleRight(i: number) {
    setRight((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));
  }

  return (
    <div className="stack" style={{ maxWidth: 640 }}>
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title={say("Ask the class")}
                  description={say("One question or an exit ticket, live in one click. It is saved in My quizzes like any quiz.")} />

      <section className="card stack" aria-labelledby="quick-q-title">
        <h2 id="quick-q-title" style={{ margin: 0 }}>{say("Quick question")}</h2>
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (!problem) ask("question"); }}>
          <FloatingInput id="quick-text" label={say("Question")} type="text" maxLength={200} value={text}
                         onChange={(e) => setText(e.target.value)} />
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className="muted">{say("Answers: tick the right one(s). Tick none and it is a poll.")}</legend>
            {answers.map((a, i) => (
              <div className="row" key={i} style={{ gap: 8 }}>
                <input type="checkbox" checked={right.includes(i)} onChange={() => toggleRight(i)} aria-label={say("Answer {n} is right", { n: (i + 1) })} />
                <input type="text" maxLength={100} value={a} aria-label={say("Answer {n}", { n: (i + 1) })} style={{ flex: 1 }}
                       onChange={(e) => setAnswers(answers.map((x, j) => (j === i ? e.target.value : x)))} />
              </div>
            ))}
          </fieldset>
          {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
          <div className="row" style={{ gap: 12, flexWrap: "wrap", alignItems: "center" }}>
            <button className="btn btn-primary" type="submit" disabled={busy !== null || problem !== null}>
              {busy === "question" ? say("Starting…") : right.length === 0 ? say("Ask it as a poll") : say("Ask it now")}
            </button>
            {problem && text.trim() && <span className="muted" role="status">{say.known(problem)}</span>}
          </div>
        </form>
      </section>

      <section className="card stack" aria-labelledby="quick-t-title">
        <h2 id="quick-t-title" style={{ margin: 0 }}>{say("Exit ticket")}</h2>
        <p className="muted" style={{ margin: 0 }}>{say("Three prompts at the end of a lesson, with no scores:")}</p>
        <ol style={{ margin: 0 }}>
          {EXIT_TICKET_PROMPTS.map((p) => <li key={p}>{say.known(p)}</li>)}
        </ol>
        <div className="row">
          <button className="btn btn-primary" type="button" disabled={busy !== null} onClick={() => ask("ticket")}>
            {busy === "ticket" ? say("Starting…") : say("Start the exit ticket")}
          </button>
        </div>
      </section>
    </div>
  );
}
