"use client";

import Link from "next/link";
import { FloatingInput } from "@/components/ui/FloatingField";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { BarChart3, Download, TriangleAlert } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { UsagePanel } from "@/components/UsagePanel";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError, downloadFile } from "@/lib/api";
import { byName } from "@/lib/classGroups";
import { gradeLabel } from "@/lib/content";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { DATE_PRESETS, DatePreset, defaultRange, NEEDS_HELP_BELOW, percentTone, presetRange, rangeQuery, SchoolReport, withQuery } from "@/lib/reports";

export default function SchoolReportsRoute() {
  return (
    <AppFrame>
      <Suspense>
        <SchoolReports />
      </Suspense>
    </AppFrame>
  );
}

/**
 * The school admin's view (wave3-plan.md, W44): how much IS Quiz is used by teacher, class and grade, how many students
 * are active, and the classes under 50%. Counts and percentages only: a child's own answers stay in the teacher's game
 * report. Each class opens its class report.
 */
type SchoolTab = "usage" | "results";

/** Usage and adoption first (who uses IS Quiz), then the results by class, teacher and grade. Arrow keys move between the tabs. */
function SchoolTabs({ tab, setTab }: { tab: SchoolTab; setTab: (t: SchoolTab) => void }) {
  const say = useSay();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabs: { id: SchoolTab; label: string }[] = [{ id: "usage", label: "Usage and adoption" }, { id: "results", label: "Results by batch" }];
  function keys(e: React.KeyboardEvent, i: number) {
    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    setTab(next.id);
    refs.current[next.id]?.focus();
  }
  return (
    <div className="tabs" role="tablist" aria-label={say("School report")}>
      {tabs.map((t, i) => (
        <button key={t.id} id={"sc-tab-" + t.id} ref={(el) => { refs.current[t.id] = el; }} type="button" role="tab" aria-selected={tab === t.id}
                aria-controls="sc-panel" tabIndex={tab === t.id ? 0 : -1} className={tab === t.id ? "active" : ""}
                onClick={() => setTab(t.id)} onKeyDown={(e) => keys(e, i)}>{say.known(t.label)}</button>
      ))}
    </div>
  );
}

function SchoolReports() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const params = useSearchParams();
  const initial = defaultRange();
  const from = params.get("from") ?? initial.from;
  const to = params.get("to") ?? initial.to;
  const [report, setReport] = useState<SchoolReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const admin = isSchoolAdmin(me);
  const query = rangeQuery({ from, to });
  const [tab, setTab] = useState<SchoolTab>("usage");

  useEffect(() => {
    if (!admin) return;
    setReport(null);
    setError(null);
    api<SchoolReport>(withQuery("/api/v1/reports/school", query)).then(setReport)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the school report."));
  }, [admin, query]);

  function set(next: Record<string, string>) {
    router.replace("/admin/reports?" + new URLSearchParams({ from, to, ...next }).toString(), { scroll: false });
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

  async function download(kind: "csv" | "xlsx") {
    try {
      await downloadFile(withQuery("/api/v1/reports/school/report." + kind, query), "School report." + kind);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not prepare the file. Please try again.");
    }
  }

  if (!admin) {
    return <div className="alert alert-danger" role="alert">{say("Only school admins can see the school report. Teachers see their own classes under Reports.")}</div>;
  }

  const groups = byName((report?.classes ?? []).map((c) => ({ code: c.classCode, name: c.name })));
  return (
    <div className="stack">
      <PageHeader title={say("School reports")}
                  description={say("How IS Quiz is used across your school, and which classes are finding it hard.")}
                  action={tab === "results" && report && <div className="adm-header-actions">
                    <button type="button" className="btn btn-light" onClick={() => download("csv")}><Download aria-hidden="true" />{say("Download CSV")}</button>
                    <button type="button" className="btn btn-light" onClick={() => download("xlsx")}><Download aria-hidden="true" />{say("Download Excel")}</button>
                  </div>} />
      <form className="report-filters" aria-label={say("Dates")} onSubmit={(e) => e.preventDefault()}>
        <div className="date-presets">
          {DATE_PRESETS.map((p) => (
            <button key={p.value} type="button"
                    className={"btn btn-sm" + (activePreset() === p.value ? " btn-primary" : " btn-light")}
                    onClick={() => pickPreset(p.value)}>{say.known(p.label)}</button>
          ))}
        </div>
        {activePreset() === "custom" && <>
          <FloatingInput id="sc-from" label={say("From")} type="date" floated value={from} max={to}
                         onChange={(e) => e.target.value && set({ from: e.target.value })} />
          <FloatingInput id="sc-to" label={say("To")} type="date" floated value={to} min={from}
                         onChange={(e) => e.target.value && set({ to: e.target.value })} />
        </>}
      </form>
      <SchoolTabs tab={tab} setTab={setTab} />
      {tab === "usage" && <div id="sc-panel" role="tabpanel" aria-labelledby="sc-tab-usage"><UsagePanel from={from} to={to} /></div>}
      {tab === "results" && error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {tab === "results" && !report && !error && <LoadingState label={say("Loading the school report")} />}
      {tab === "results" && report && (
        <div id="sc-panel" role="tabpanel" aria-labelledby="sc-tab-results" className="stack">
          <div className="report-cards">
            <div className="card"><span className="muted">{say("Games finished")}</span><strong className="num">{report.totals.games}</strong></div>
            <div className="card"><span className="muted">{say("Assignments made")}</span><strong className="num">{report.totals.assignments}</strong></div>
            <div className="card"><span className="muted">{say("Active students")}</span><strong className="num">{report.totals.students}</strong></div>
            <div className="card"><span className="muted">{say("Accuracy")}</span><strong className="num">{report.totals.answers ? report.totals.percent + "%" : "–"}</strong></div>
          </div>

          {report.classesBelow.length > 0 && (
            <div className="alert alert-warning" role="status">
              <TriangleAlert aria-hidden="true" />
              <span>
                <strong>{report.classesBelow.length === 1 ? say("1 batch is under {percent}%:", { percent: NEEDS_HELP_BELOW })
                  : say("{n} batches are under {percent}%:", { n: report.classesBelow.length, percent: NEEDS_HELP_BELOW })}</strong>{" "}
                {groups.filter((g) => report.classesBelow.includes(g.code)).map((g, i) => (
                  <span key={g.code}>{i > 0 && ", "}<Link href={"/teacher/reports?class=" + encodeURIComponent(g.code) + "&" + query}>{g.name}</Link></span>
                ))}
              </span>
            </div>
          )}

          <section className="card stack" aria-labelledby="sc-classes-title">
            <div>
              <h2 id="sc-classes-title">{say("Batches")}</h2>
              <p className="muted">{say("Lowest accuracy first. Open a batch to see its report.")}</p>
            </div>
            {report.classes.length === 0 ? (
              <EmptyState icon={BarChart3} title={say("No batch results in these days")}>{say("Results appear when signed-in students of a batch do a game or an assignment.")}</EmptyState>
            ) : (
              <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="sc-classes">
                <table className="sticky-head adm-table">
                  <caption id="sc-classes" className="sr-only">{say("Batches by accuracy, lowest first")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{say("Batch")}</th><th scope="col">{say("Grade")}</th><th scope="col" className="num">{say("Games and assignments")}</th>
                      <th scope="col" className="num">{say("Students")}</th><th scope="col" className="num">{say("Answers")}</th><th scope="col">{say("Accuracy")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.classes.map((c) => (
                      <tr key={c.classCode}>
                        <th scope="row"><Link href={"/teacher/reports?class=" + encodeURIComponent(c.classCode) + "&" + query}>{groups.find((g) => g.code === c.classCode)?.name}</Link></th>
                        <td>{c.grade === null ? "–" : gradeLabel(c.grade, say)}</td>
                        <td className="num">{c.sessions}</td>
                        <td className="num">{c.students}</td>
                        <td className="num">{c.answers}</td>
                        <td><span className={"chip chip-" + percentTone(c.percent)}>{c.percent}%</span>{c.below && <> <span className="chip chip-danger">{say("Under {percent}%", { percent: NEEDS_HELP_BELOW })}</span></>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card stack" aria-labelledby="sc-teachers-title">
            <div>
              <h2 id="sc-teachers-title">{say("Teachers")}</h2>
              <p className="muted">{say("Games and assignments by teacher in these days.")}</p>
            </div>
            {report.teachers.length === 0 ? (
              <EmptyState icon={BarChart3} title={say("No games or assignments in these days")}>{say("Nothing was finished or made in this range.")}</EmptyState>
            ) : (
              <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="sc-teachers">
                <table className="sticky-head adm-table">
                  <caption id="sc-teachers" className="sr-only">{say("Use by teacher")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{say("Teacher")}</th><th scope="col" className="num">{say("Games")}</th><th scope="col" className="num">{say("Assignments")}</th>
                      <th scope="col" className="num">{say("Students who answered")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.teachers.map((t) => (
                      <tr key={t.userId}>
                        <th scope="row">{t.name}</th><td className="num">{t.games}</td><td className="num">{t.assignments}</td><td className="num">{t.students}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {report.grades.length > 0 && (
            <section className="card stack" aria-labelledby="sc-grades-title">
              <div>
                <h2 id="sc-grades-title">{say("Grades")}</h2>
                <p className="muted">{say("Use and accuracy by grade.")}</p>
              </div>
              <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="sc-grades">
                <table className="adm-table">
                  <caption id="sc-grades" className="sr-only">{say("Use and accuracy by grade")}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{say("Grade")}</th><th scope="col" className="num">{say("Batches")}</th><th scope="col" className="num">{say("Games and assignments")}</th>
                      <th scope="col" className="num">{say("Students")}</th><th scope="col">{say("Accuracy")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.grades.map((g) => (
                      <tr key={String(g.grade)}>
                        <th scope="row">{g.grade === null ? say("No grade") : gradeLabel(g.grade, say)}</th>
                        <td className="num">{g.classes}</td><td className="num">{g.sessions}</td><td className="num">{g.students}</td>
                        <td><span className={"chip chip-" + percentTone(g.percent)}>{g.percent}%</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
