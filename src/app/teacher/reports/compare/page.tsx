"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { AssignmentResults, AssignmentSummary } from "@/lib/assignments";
import { groupName } from "@/lib/classGroups";
import { Assigned, ClassResult, commonGroups, compareClasses, Comparison, QuizGroup } from "@/lib/compareClasses";
import { useSay } from "@/lib/say";
import { gameAttempts, LiveGameLite, LiveReportLite, reportableGame } from "@/lib/liveReports";

export default function CompareRoute() {
  return (
    <AppFrame>
      <Compare />
    </AppFrame>
  );
}

/** Gap 29: a common assessment: the same quiz given to several classes, with the classes side by side. */
function Compare() {
  const say = useSay();
  const [list, setList] = useState<Assigned[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<QuizGroup | null>(null);
  const [table, setTable] = useState<Comparison | null>(null);

  useEffect(() => {
    // Part run P14: live games of the same quiz count as a class's result too; the newest per class is compared.
    Promise.all([
      api<AssignmentSummary[]>("/api/v1/assignments/mine"),
      api<LiveGameLite[]>("/api/v1/live/games/mine").catch(() => [] as LiveGameLite[]),
    ]).then(([assignments, games]) => setList([
      ...assignments.map((a) => ({ at: a.createdAt, item: { assignmentId: a.assignmentId, title: a.title, classCode: a.classCode, className: a.className,
        quizKey: a.quizKey, finished: a.finished } as Assigned })),
      ...games.filter(reportableGame).map((g) => ({ at: g.createdAt, item: { assignmentId: g.gameId, title: g.quizTitle,
        classCode: g.classCode, className: g.className, quizKey: g.quizKey ?? undefined, finished: g.players, kind: "game" } as Assigned })),
    ].sort((x, y) => x.at.localeCompare(y.at)).map((x) => x.item)))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load your assignments."));
  }, []);

  async function show(g: QuizGroup) {
    setPicked(g);
    setTable(null);
    setError(null);
    try {
      const results = await Promise.all(g.assignments.map((a): Promise<ClassResult> => a.kind === "game"
        ? api<LiveReportLite>("/api/v1/live/games/" + a.assignmentId + "/report")
          .then((r) => ({ classCode: a.classCode as string, className: groupName(a), attempts: gameAttempts(r), questions: r.questions }))
        : api<AssignmentResults>("/api/v1/assignments/" + a.assignmentId + "/results")
          .then((r) => ({ classCode: a.classCode as string, className: groupName(a), attempts: r.attempts, questions: r.questions }))));
      setTable(compareClasses(results));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not compare those classes. Try again.");
    }
  }

  if (error && !list) return <ErrorState message={say.known(error)} />;
  if (!list) return <LoadingState label={say("Loading your assignments")} />;
  const groups = commonGroups(list);

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/teacher/reports", label: "Reports" }]} title={say("Compare classes")}
                  description={say("The same quiz given to more than one class, side by side.")} />
      {groups.length === 0 ? (
        <EmptyState title={say("No quiz has gone to two classes yet")}>{say("When you assign a quiz, choose a class and tick \"Also give it to\" for the others. They show up here.")}</EmptyState>
      ) : (
        <div className="card stack">
          <strong>{say("Choose a quiz")}</strong>
          {groups.map((g) => (
            <button key={g.quizKey} type="button" className="btn btn-light" aria-pressed={picked?.quizKey === g.quizKey} onClick={() => void show(g)}>
              {g.title} · {g.assignments.map((a) => a.kind === "game" ? say("{group} (live game)", { group: groupName(a) }) : groupName(a)).join(", ")}
            </button>
          ))}
        </div>
      )}
      {error && <p className="field-error" role="alert">{say.known(error)}</p>}
      {picked && table && (
        <div className="table-scroll" tabIndex={0} role="region" aria-label={say("Classes compared")}>
          <table className="sticky-head">
            <thead><tr><th>{picked.title}</th>{table.classes.map((c) => <th key={c.classCode}>{c.className}</th>)}</tr></thead>
            <tbody>
              <tr><td><strong>{say("Finished")}</strong></td>{table.classes.map((c) => <td key={c.classCode}>{c.finished}</td>)}</tr>
              <tr><td><strong>{say("Average")}</strong></td>{table.classes.map((c) => <td key={c.classCode}><strong>{c.average === null ? "–" : c.average + "%"}</strong></td>)}</tr>
              {table.questions.map((q) => (
                <tr key={q.number}><td>{q.number}. {q.text}</td>{q.percents.map((p, i) => <td key={i}>{p === null ? "–" : p + "%"}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p><Link href="/teacher/reports">{say("Back to reports")}</Link></p>
    </div>
  );
}
