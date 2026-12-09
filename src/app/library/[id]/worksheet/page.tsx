"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { Worksheet } from "@/components/Worksheet";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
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
  const { id } = useParams<{ id: string }>();
  const [detail, setDetail] = useState<LibraryDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<LibraryDetail>("/api/v1/library/quizzes/" + id).then(setDetail)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load this quiz."));
  }, [id]);

  if (error) return <ErrorState message={error} />;
  if (!detail) return <LoadingState rows={5} label="Loading the quiz" />;
  const q = detail.quiz;
  return (
    <Worksheet title={q.title} facts={gradeLabel(q.grade) + " · " + q.subject + (q.unit ? " · " + q.unit : "")}
               back={{ href: "/library/" + id, label: q.title }}
               questions={detail.questions.map((x) => {
                 // The preview carries every right choice for a multi-select; one for the rest.
                 const all = (x as { correctIndexes?: number[] }).correctIndexes;
                 return { type: x.type, text: x.text, choices: x.choices, explanation: x.explanation,
                   payload: x.payload as Record<string, unknown> | null,
                   correctIndexes: all ?? (x.correctIndex >= 0 ? [x.correctIndex] : []),
                   video: (x.payload as Record<string, unknown> | null)?.video as
                     { id: string; start?: number | null; end?: number | null } | null | undefined,
                   passage: (x.payload as Record<string, unknown> | null)?.passage as
                     { title?: string; text: string } | null | undefined };
               })} />
  );
}
