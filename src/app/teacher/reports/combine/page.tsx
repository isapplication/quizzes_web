"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { AssignmentResults, AssignmentSummary } from "@/lib/assignments";
import { AttemptLite, columnAverages, combine, combinedCsv, CombinedRow } from "@/lib/combineReports";
import { gameAttempts, gameLabel, LiveGameLite, LiveReportLite, reportableGame } from "@/lib/liveReports";

/** Part run P14: an assignment or a finished live game, as one choice. */
interface Source { id: string; title: string; classCode: string | null; finished: number; load: () => Promise<AttemptLite[]> }

const MOST = 8;

export default function CombineRoute() {
  return (
    <AppFrame>
      <Combine />
    </AppFrame>
  );
}

/**
 * Gap 28: pick several assignments and see their results as one table, a row per student, with a file to download.
 * Part run P14: finished live games can be picked too.
 */
function Combine() {
  const [list, setList] = useState<Source[] | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [table, setTable] = useState<{ titles: string[]; rows: CombinedRow[] } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      api<AssignmentSummary[]>("/api/v1/assignments/mine"),
      // Live games are extra: if they cannot be loaded, the assignments are still listed.
      api<LiveGameLite[]>("/api/v1/live/games/mine").catch(() => [] as LiveGameLite[]),
    ]).then(([assignments, games]) => setList([
      ...assignments.map((a): Source => ({ id: "a:" + a.assignmentId, title: a.title, classCode: a.classCode, finished: a.finished,
        load: () => api<AssignmentResults>("/api/v1/assignments/" + a.assignmentId + "/results").then((r) => r.attempts) })),
      ...games.filter(reportableGame).map((g): Source => ({ id: "g:" + g.gameId, title: gameLabel(g), classCode: g.classCode, finished: g.players,
        load: () => api<LiveReportLite>("/api/v1/live/games/" + g.gameId + "/report").then(gameAttempts) })),
    ])).catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load your assignments."));
  }, []);

  function toggle(id: string) {
    setTable(null);
    setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= MOST ? c : [...c, id]));
  }

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const picked = (list ?? []).filter((a) => chosen.includes(a.id));
      const results = await Promise.all(picked.map((a) => a.load()));
      const titles = picked.map((a) => a.title);
      setTable({ titles, rows: combine(results.map((attempts, i) => ({ title: titles[i], attempts }))) });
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
                  description="Pick two or more assignments or live games to see each student's result in one table." />
      {list.length < 2 ? (
        <EmptyState title="You need two assignments or games">Make another assignment or play a live game, then come back to combine them.</EmptyState>
      ) : (
        <fieldset className="card stack">
          <legend>Assignments and live games (up to {MOST})</legend>
          {list.map((a) => (
            <label key={a.id} className="row">
              <input type="checkbox" checked={chosen.includes(a.id)} onChange={() => toggle(a.id)} />
              {a.title}{a.classCode ? " · class " + a.classCode : ""} <span className="muted">· {a.finished} finished</span>
            </label>
          ))}
          {error && <p className="field-error" role="alert">{error}</p>}
          <div className="row">
            <button type="button" className="btn btn-primary" disabled={chosen.length < 2 || busy} onClick={() => void run()}>
              {busy ? "Combining…" : "Combine " + chosen.length + " results"}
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
