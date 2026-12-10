"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { AssignmentResults, AssignmentSummary } from "@/lib/assignments";
import { columnAverages, combine, combinedCsv, CombinedRow } from "@/lib/combineReports";

const MOST = 8;

export default function CombineRoute() {
  return (
    <AppFrame>
      <Combine />
    </AppFrame>
  );
}

/** Gap 28: pick several assignments and see their results as one table, a row per student, with a file to download. */
function Combine() {
  const [list, setList] = useState<AssignmentSummary[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [table, setTable] = useState<{ titles: string[]; rows: CombinedRow[] } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<AssignmentSummary[]>("/api/v1/assignments/mine").then(setList)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load your assignments."));
  }, []);

  function toggle(id: string) {
    setTable(null);
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= MOST ? c : [...c, id]));
  }

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const picked = (list ?? []).filter((a) => chosen.includes(a.assignmentId));
      const results = await Promise.all(picked.map((a) => api<AssignmentResults>("/api/v1/assignments/" + a.assignmentId + "/results")));
      const titles = picked.map((a) => a.title);
      setTable({ titles, rows: combine(results.map((r, i) => ({ title: titles[i], attempts: r.attempts }))) });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quizplayo could not combine those. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function download() {
    if (!table) return;
    const url = URL.createObjectURL(new Blob([combinedCsv(table.titles, table.rows)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "combined-results.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (error && !list) return <ErrorState message={error} />;
  if (!list) return <LoadingState rows={4} label="Loading your assignments" />;
  const averages = table ? columnAverages(table.rows, table.titles.length) : [];

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/teacher/reports", label: "Reports" }]} title="Combine assignments"
                  description="Pick two or more assignments to see each student's result in one table." />
      {list.length < 2 ? (
        <EmptyState title="You need two assignments">Make another assignment, then come back to combine them.</EmptyState>
      ) : (
        <fieldset className="card stack">
          <legend>Assignments (up to {MOST})</legend>
          {list.map((a) => (
            <label key={a.assignmentId} className="row">
              <input type="checkbox" checked={chosen.includes(a.assignmentId)} onChange={() => toggle(a.assignmentId)} />
              {a.title}{a.classCode ? " · class " + a.classCode : ""} <span className="muted">· {a.finished} finished</span>
            </label>
          ))}
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="row">
            <button type="button" className="btn btn-primary" disabled={chosen.length < 2 || busy} onClick={() => void run()}>
              {busy ? "Combining…" : "Combine " + chosen.length + " assignments"}
            </button>
          </div>
        </fieldset>
      )}
      {table && (
        <>
          <p className="hint">Students are matched by name, and a student who did one twice shows their best try. Two different students with the same name would be merged.</p>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Combined results">
            <table className="sticky-head">
              <thead><tr><th>Student</th>{table.titles.map((t, i) => <th key={i}>{t}</th>)}<th>Average</th><th>Done</th></tr></thead>
              <tbody>
                {table.rows.map((r) => (
                  <tr key={r.name.toLowerCase()}>
                    <td>{r.name}</td>
                    {r.percents.map((p, i) => <td key={i}>{p === null ? "–" : p + "%"}</td>)}
                    <td><strong>{r.average === null ? "–" : r.average + "%"}</strong></td>
                    <td>{r.done} of {table.titles.length}</td>
                  </tr>
                ))}
                <tr><td><strong>Class average</strong></td>{averages.map((p, i) => <td key={i}><strong>{p === null ? "–" : p + "%"}</strong></td>)}<td /><td /></tr>
              </tbody>
            </table>
          </div>
          <div className="row"><button type="button" className="btn btn-light" onClick={download}>Download as a spreadsheet file (CSV)</button></div>
        </>
      )}
      <p><Link href="/teacher/reports">Back to reports</Link></p>
    </div>
  );
}
