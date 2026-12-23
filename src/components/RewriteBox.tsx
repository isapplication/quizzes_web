"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import type { QuizView } from "@/lib/content";
import { useSay } from "@/lib/say";
import { handoff, HANDOFF_KEY, LANGUAGES, LEVELS, type Rewrite } from "@/lib/rewriteQuiz";

/**
 * Gaps 55 and 56: "this quiz in another language" or "at another reading level", drafted by AI Studio from the quiz's own
 * questions. It opens AI Studio with the questions and the instruction filled in; the teacher sees the cost, presses Draft,
 * reviews every question and saves a new quiz. The original is never changed.
 */
export function RewriteBox({ view }: { view: QuizView }) {
  const say = useSay();
  const router = useRouter();
  const id = useId();
  const [choice, setChoice] = useState("L:Spanish");
  const [problem, setProblem] = useState<string | null>(null);

  function go() {
    const rewrite: Rewrite = choice.startsWith("L:")
      ? { kind: "LANGUAGE", language: choice.slice(2) }
      : { kind: "LEVEL", level: choice.slice(2) };
    const h = handoff(rewrite, { grade: view.quiz.grade, subject: view.quiz.subject }, view.questions);
    if (typeof h === "string") {
      setProblem(h);
      return;
    }
    try {
      window.sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(h));
    } catch {
      setProblem("Your browser would not hold the questions for AI Studio. Allow site storage for this page and try again.");
      return;
    }
    router.push("/teacher/studio?rewrite=1");
  }

  return (
    <section id="rewrite" className="con-quiz-section" aria-label={say("Rewrite with AI")}>
      <div className="card stack">
        <h2>{say("Rewrite with AI")}</h2>
        <p className="hint">{say("Draft this quiz in another language, or at a simpler or harder reading level. AI Studio writes it from these questions (the first ten), checks every answer, and you review it before it is saved as a new quiz. This quiz stays as it is.")}</p>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <label htmlFor={id} className="sr-only">{say("Rewrite as")}</label>
          <select id={id} value={choice} onChange={(e) => { setChoice(e.target.value); setProblem(null); }}>
            <optgroup label={say("Another language")}>
              {LANGUAGES.map((l) => <option key={l} value={"L:" + l}>{say.known(l)}</option>)}
            </optgroup>
            <optgroup label={say("Another reading level")}>
              {LEVELS.map((l) => <option key={l.id} value={"R:" + l.id}>{say.known(l.label)}</option>)}
            </optgroup>
          </select>
          <button type="button" className="btn btn-light" onClick={go}>{say("Open in AI Studio")}</button>
        </div>
        {problem && <div className="alert alert-danger" role="alert">{say.known(problem)}</div>}
      </div>
    </section>
  );
}
