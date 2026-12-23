"use client";

import { pageTag } from "@/lib/pageTag";
import Link from "next/link";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { useCallback, useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import type { QuizSummary } from "@/lib/content";
import type { StudentQuestion } from "@/lib/studentQuestions";
import { useSay } from "@/lib/say";
import { MessageCircleQuestion } from "lucide-react";

const MAX_REASON = 200;

/** Questions the teacher's students wrote: approve one into a quiz, or say why it is not being used. */
export default function StudentQuestionsPage() {
  return (
    <AppFrame>
      <StudentQuestions />
    </AppFrame>
  );
}

function StudentQuestions() {
  const say = useSay();
  const [waiting, setWaiting] = useState<StudentQuestion[] | null>(null);
  const [quizzes, setQuizzes] = useState<QuizSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [sent, mine] = await Promise.all([
        api<StudentQuestion[]>("/api/v1/student-questions/waiting"),
        api<QuizSummary[]>("/api/v1/content/quizzes/mine"),
      ]);
      setWaiting(sent);
      setQuizzes(mine);
      setError(null);
    } catch (e) {
      setWaiting([]);
      setQuizzes([]);
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load the questions your students sent.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function decide(question: StudentQuestion, path: string, body: unknown, said: string) {
    setBusy(question.id);
    setDone(null);
    try {
      await api("/api/v1/student-questions/" + question.id + path, { method: "POST", body });
      setDone(said);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save that. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="stack">
      <PageHeader
        title={say("Questions from students")}
        description={say("Questions your students wrote. Approving one adds it to a quiz of yours, where you can edit it before publishing.")}
      />

      {error && <ErrorState message={say.known(error)} onRetry={() => void load()} />}
      <div role="status" aria-live="polite">
        {done && <span className="alert alert-success" style={{ display: "block" }}>{say.known(done)}</span>}
      </div>

      {!waiting && <LoadingState rows={3} label={say("Loading questions from students")} />}

      {waiting && waiting.length === 0 && !error && (
        <EmptyState icon={MessageCircleQuestion} title={say("Nothing waiting")}>{say("Questions your students write appear here. Ask your class to open “Write a question”.")}</EmptyState>
      )}

      {waiting && waiting.length > 0 && quizzes && quizzes.length === 0 && (
        <p className="alert alert-warning">
          {say.parts("You need a quiz of your own before you can approve a question. {link}, then come back.", { link: <Link href="/home">{say("Make one on your home page")}</Link> })}
        </p>
      )}

      {waiting?.map((question) => (
        <Waiting
          key={question.id}
          question={question}
          quizzes={quizzes ?? []}
          busy={busy === question.id}
          onApprove={(quizId) =>
            decide(question, "/approve", { quizId }, "Added to your quiz. Publish the quiz to play it.")
          }
          onReject={(reason) =>
            decide(question, "/reject", { reason }, "You told " + question.studentName + " it is not being used.")
          }
        />
      ))}
    </div>
  );
}

function Waiting({ question, quizzes, busy, onApprove, onReject }: {
  question: StudentQuestion;
  quizzes: QuizSummary[];
  busy: boolean;
  onApprove: (quizId: string) => void;
  onReject: (reason: string) => void;
}) {
  const say = useSay();
  const [quizId, setQuizId] = useState("");
  const [reason, setReason] = useState("");
  const chosen = quizId || quizzes[0]?.quizId || "";

  return (
    <section className="card stack">
      <div>
        <span className="chip">{question.studentName}</span>{" "}
        <span className="muted">{say("sent {createdAt}", { createdAt: new Date(question.createdAt).toLocaleDateString(pageTag()) })}</span>
        <h2 style={{ marginTop: 6 }}><bdi>{question.text}</bdi></h2>
      </div>

      <ol style={{ margin: 0, paddingInlineStart: 20 }}>
        {question.choices.map((choice, i) => (
          <li key={i}>
            {choice}
            {i === question.correctIndex && <> — <strong>{say("marked right")}</strong></>}
          </li>
        ))}
      </ol>

      {question.explanation && <p className="muted" style={{ margin: 0 }}>{say("Why: {explanation}", { explanation: question.explanation })}</p>}

      <FloatingSelect id={"quiz-" + question.id} label={say("Add it to")} value={chosen}
                      disabled={quizzes.length === 0 || busy} onChange={(e) => setQuizId(e.target.value)}>
        {quizzes.map((quiz) => (
          <option key={quiz.quizId} value={quiz.quizId}>
            {say("{title} ({questionCount} questions)", { title: quiz.title, questionCount: quiz.questionCount })}</option>
        ))}
      </FloatingSelect>

      <FloatingInput id={"reason-" + question.id}
                     label={say("Why not, if you turn it down (you can leave this blank)")}
                     type="text" maxLength={MAX_REASON} value={reason} disabled={busy}
                     onChange={(e) => setReason(e.target.value)} />

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || chosen === ""}
          onClick={() => onApprove(chosen)}
        >
          {busy ? say("Saving…") : say("Approve and add")}
        </button>
        <button type="button" className="btn btn-light" disabled={busy} onClick={() => onReject(reason)}>{say("Don't use it")}</button>
      </div>
    </section>
  );
}
