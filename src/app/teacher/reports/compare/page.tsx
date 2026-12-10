"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { AssignmentResults, AssignmentSummary } from "@/lib/assignments";
import { commonGroups, compareClasses, Comparison, QuizGroup } from "@/lib/compareClasses";

export default function CompareRoute() {
  return (
    <AppFrame>
      <Compare />
    </AppFrame>
  );
}

/** Gap 29: a common assessment: the same quiz given to several classes, with the classes side by side. */
function Compare() {
  const [list, setList] = useState<AssignmentSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<QuizGroup | null>(null);
  const [table, setTable] = useState<Comparison | null>(null);

  useEffect(() => {
    api<AssignmentSummary[]>("/api/v1/assignments/mine").then(setList)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load your assignments."));
  }, []);

  async function show(g: QuizGroup) {
    setPicked(g);
    setTable(null);
    setError(null);
    try {
      const results = await Promise.all(g.assignments.map((a) => api<AssignmentResults>("/api/v1/assignments/" + a.assignmentId + "/results")));
      setTable(compareClasses(results.map((r, i) => ({ classCode: g.assignments[i].classCode as string, attempts: r.attempts, questions: r.questions }))));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quizplayo could not compare those classes. Try again.");
    }
  }

  if (error && !list) return <ErrorState message={error} />;
  if (!list) return <LoadingState rows={4} label="Loading your assignments" />;
  const groups = commonGroups(list.map((a) => ({ assignmentId: a.assignmentId, title: a.title, classCode: a.classCode, quizKey: a.quizKey, finished: a.finished })));

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/teacher/reports", label: "Reports" }]} title="Compare classes"
                  description="The same quiz given to more than one class, side by side." />
      {groups.length === 0 ? (
        <EmptyState title="No quiz has gone to two classes yet">
          When you assign a quiz, choose a class and tick &quot;Also give it to&quot; for the others. They show up here.
        </EmptyState>
      ) : (
        <div className="card stack">
          <strong>Choose a quiz</strong>
          {groups.map((g) => (
            <button key={g.quizKey} type="button" className="btn btn-light" aria-pressed={picked?.quizKey === g.quizKey} onClick={() => void show(g)}>
              {g.title} · classes {g.assignments.map((a) => a.classCode).join(", ")}
            </button>
          ))}
        </div>
      )}
      {error && <p className="field-error" role="alert">{error}</p>}
      {picked && table && (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Classes compared">
          <table className="sticky-head">
            <thead><tr><th>{picked.title}</th>{table.classes.map((c) => <th key={c.classCode}>Class {c.classCode}</th>)}</tr></thead>
            <tbody>
              <tr><td><strong>Finished</strong></td>{table.classes.map((c) => <td key={c.classCode}>{c.finished}</td>)}</tr>
              <tr><td><strong>Average</strong></td>{table.classes.map((c) => <td key={c.classCode}><strong>{c.average === null ? "–" : c.average + "%"}</strong></td>)}</tr>
              {table.questions.map((q) => (
                <tr key={q.number}><td>{q.number}. {q.text}</td>{q.percents.map((p, i) => <td key={i}>{p === null ? "–" : p + "%"}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p><Link href="/teacher/reports">Back to reports</Link></p>
    </div>
  );
}
