"use client";

import Link from "next/link";
import { FloatingInput } from "@/components/ui/FloatingField";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { Trend } from "@/components/Trend";
import { StudentProgress } from "@/components/StudentProgress";
import { StudentStandardsList } from "@/components/MasteryViews";
import { CalendarSearch } from "lucide-react";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { LevelCard } from "@/components/LevelCard";
import { AdjustmentsCard } from "@/components/AdjustmentsCard";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { DATE_PRESETS, DatePreset, defaultRange, percentTone, presetRange, rangeQuery, sourceLink, StudentReport, withQuery } from "@/lib/reports";

export default function StudentTimelineRoute() {
  return (
    <AppFrame>
      <Suspense>
        <StudentTimeline />
      </Suspense>
    </AppFrame>
  );
}

/** One student's games and assignments over time, for their teachers and the school admin. */
function StudentTimeline() {
  const { userId } = useParams<{ userId: string }>();
  const router = useRouter();
  const params = useSearchParams();
  const initial = defaultRange();
  const from = params.get("from") ?? initial.from;
  const to = params.get("to") ?? initial.to;
  const [report, setReport] = useState<StudentReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setReport(null);
    setError(null);
    api<StudentReport>(withQuery("/api/v1/reports/students/" + userId, rangeQuery({ from, to }))).then(setReport)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load this student's report."));
  }, [userId, from, to]);

  function set(next: Record<string, string>) {
    router.replace("/teacher/reports/students/" + userId + "?" + new URLSearchParams({ from, to, ...next }).toString(), { scroll: false });
  }

  const [customOpen, setCustomOpen] = useState(false);

  function activePreset(): DatePreset {
    if (customOpen) return "custom";
    for (const p of DATE_PRESETS) {
      if (p.value === "custom") continue;
      const r = presetRange(p.value);
      if (r && r.from === from && r.to === to) return p.value;
    }
    return "custom";
  }

  function pickPreset(p: DatePreset) {
    const r = presetRange(p);
    setCustomOpen(p === "custom");
    if (r) set(r);
  }

  if (error && !report) {
    return (
      <div className="stack">
        <ErrorState message={error} />
        <p><Link className="btn btn-light" href="/teacher/reports">Back to class reports</Link></p>
      </div>
    );
  }
  if (!report) return <LoadingState rows={5} label="Loading the student's report" />;

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/teacher/reports", label: "Reports" }]} title={report.name}
                  description={<>{report.grade !== null && <>{gradeLabel(report.grade)} · </>}Games and assignments your classes did</>}
                  action={<div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                    <Link className="btn btn-light" href={"/profile/" + userId} prefetch={false}>Profile</Link>
                    <Link className="btn btn-light" href="/teacher/reports">All class reports</Link>
                  </div>} />
      <form className="report-filters" onSubmit={(e) => e.preventDefault()}>
        <div className="date-presets">
          {DATE_PRESETS.map((p) => (
            <button key={p.value} type="button"
                    className={"btn btn-sm" + (activePreset() === p.value ? " btn-primary" : " btn-light")}
                    onClick={() => pickPreset(p.value)}>{p.label}</button>
          ))}
        </div>
        {activePreset() === "custom" && <>
          <FloatingInput id="st-from" label="From" type="date" floated value={from} max={to}
                         onChange={(e) => e.target.value && set({ from: e.target.value })} />
          <FloatingInput id="st-to" label="To" type="date" floated value={to} min={from}
                         onChange={(e) => e.target.value && set({ to: e.target.value })} />
        </>}
      </form>
      <LevelCard url={"/api/v1/reports/students/" + userId + "/level"} title={report.name + "'s level"} />
      <AdjustmentsCard studentId={userId} name={report.name} />
      <div className="con-stats" role="group" aria-label={"How " + report.name + " did"}>
        <div className="con-stat"><span className="con-stat-label">Games and assignments</span><strong className="con-stat-value">{report.sessions}</strong></div>
        <div className="con-stat"><span className="con-stat-label">Accuracy</span><strong className="con-stat-value">{report.sessions ? report.percent + "%" : "–"}</strong></div>
        <div className="con-stat">
          <span className="con-stat-label">Last 5</span><strong className="con-stat-value">{report.sessions ? report.recentPercent + "%" : "–"}</strong>
          {report.needsHelp && <span className="chip chip-danger">Needs help</span>}
        </div>
        <div className="con-stat">
          <span className="con-stat-label">Trend</span>
          <Trend values={report.trend} label={"Accuracy of " + report.name} width={160} height={44} />
        </div>
      </div>
      <StudentProgress weekly={report.weekly} name={report.name} />
      <section className="card stack" aria-labelledby="st-standards">
        <h2 id="st-standards">Standards</h2>
        <StudentStandardsList studentId={userId} from={from} to={to} compare />
      </section>
      {report.timeline.length === 0 ? (
        <EmptyState title="No results in these days" icon={CalendarSearch}>Nothing from your games and assignments with {report.name} in this range. Try a longer one.</EmptyState>
      ) : (
        <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="timeline-caption">
          <table>
            <caption id="timeline-caption" className="sr-only">Games and assignments, newest first</caption>
            <thead>
              <tr>
                <th scope="col">When</th><th scope="col">What</th><th scope="col">Kind</th><th scope="col">Class</th>
                <th scope="col" className="num">Answers</th><th scope="col" className="num">Accuracy</th>
              </tr>
            </thead>
            <tbody>
              {report.timeline.map((s, i) => {
                const href = sourceLink(s);
                return (
                  <tr key={i}>
                    <td className="con-nowrap">{new Date(s.at).toLocaleDateString()}</td>
                    <th scope="row">{href ? <Link href={href}>{s.title}</Link> : s.title}</th>
                    <td>{s.source === "GAME" ? "Game" : "Assignment"}</td>
                    <td>{s.classCode ?? "–"}</td>
                    <td className="num">{s.answers}</td>
                    <td className="num"><span className={"chip chip-" + percentTone(s.percent)}>{s.percent}%</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
