"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { Worksheet } from "@/components/Worksheet";
import { api, ApiError } from "@/lib/api";
import { gradeLabel, QuizView } from "@/lib/content";
import { useSay } from "@/lib/say";
import { shown } from "@/lib/media";

export default function QuizWorksheetPage() {
  return (
    <AppFrame>
      <QuizWorksheet />
    </AppFrame>
  );
}

/** A teacher's published quiz as a printable worksheet and answer key (gap 3). */
function QuizWorksheet() {
  const say = useSay();
  const { quizId } = useParams<{ quizId: string }>();
  const [view, setView] = useState<QuizView | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<QuizView>("/api/v1/content/quizzes/" + quizId).then(setView)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load this quiz."));
  }, [quizId]);

  if (error) return <ErrorState message={say.known(error)} />;
  if (!view) return <LoadingState rows={5} label={say("Loading the quiz")} />;
  const q = view.quiz;
  return (
    <Worksheet title={q.title} facts={gradeLabel(q.grade, say) + " · " + q.subject}
               back={{ href: "/teacher/quiz/" + quizId, label: q.title }}
               pictures={view.questions.map((x) => shown(x.image))}
               questions={view.questions.map((x) => ({
                 type: x.type, text: x.text, choices: x.choices, explanation: x.explanation, payload: x.answer,
                 correctIndexes: x.correctIndexes ?? (x.correctIndex >= 0 ? [x.correctIndex] : []),
                 video: x.answer?.video as { id: string; start?: number | null; end?: number | null } | null | undefined,
                 passage: x.answer?.passage as { title?: string; text: string } | null | undefined,
               }))} />
  );
}
