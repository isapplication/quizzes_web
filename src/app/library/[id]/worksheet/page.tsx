"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { Worksheet } from "@/components/Worksheet";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { shown } from "@/lib/media";
import { useSay } from "@/lib/say";
import type { LibraryDetail } from "@/lib/library";

export default function LibraryWorksheetPage() {
  return (
    <AppFrame>
      <LibraryWorksheet />
    </AppFrame>
  );
}

/** A library quiz or activity as a printable worksheet and answer key (gap 3). */
function LibraryWorksheet() {
  const say = useSay();
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<LibraryDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<LibraryDetail>("/api/v1/library/quizzes/" + id).then(setDetail)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load this quiz."));
  }, [id]);

  if (error) return <ErrorState message={say.known(error)} />;
  if (!detail) return <LoadingState label={say("Loading the quiz")} />;
  const q = detail.quiz;
  return (
    <Worksheet title={q.title} facts={gradeLabel(q.grade, say) + " · " + q.subject + (q.unit ? " · " + q.unit : "")}
               back={{ href: "/library/" + id, label: q.title }}
               pictures={detail.questions.map((x) => shown(x.image))}
               questions={detail.questions.map((x) => {
                 return { type: x.type, text: x.text, choices: x.choices, explanation: x.explanation,
                   payload: x.payload as Record<string, unknown> | null,
                   correctIndexes: x.correctIndexes,
                   video: (x.payload as Record<string, unknown> | null)?.video as
                     { id: string; start?: number | null; end?: number | null } | null | undefined,
                   passage: (x.payload as Record<string, unknown> | null)?.passage as
                     { title?: string; text: string } | null | undefined };
               })} />
  );
}
