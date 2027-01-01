"use client";

import { byName, type ClassGroup, myGroups } from "@/lib/classGroups";
import { pageTag } from "@/lib/pageTag";
import Link from "next/link";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { Trend } from "@/components/Trend";
import { ClassMasteryPanel } from "@/components/MasteryViews";
import { AiReteachButton } from "@/components/AiReteachButton";
import { ReadyForRevision } from "@/components/ReadyForRevision";
import { ReteachButton } from "@/components/ReteachButton";
import { ClassSummary } from "@/components/ClassSummary";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError, downloadFile } from "@/lib/api";
import { isSchoolAdmin, useMe } from "@/lib/me";
import {
  ClassReport, classReteachPaths, countOf, DATE_PRESETS, DatePreset, defaultRange, percentTone, presetRange, QuestionAccuracy, rangeQuery, SchoolReport, sourceLink, StudentRow, withQuery,
} from "@/lib/reports";
import { QTYPE_LABEL, type QType } from "@/lib/questionTypes";
import { useSay } from "@/lib/say";
import { ChartColumn, Play } from "lucide-react";

export default function ReportsRoute() {
  return (
    <AppFrame>
      <Suspense>
        <Reports />
      </Suspense>
    </AppFrame>
  );
}

type TabId = "students" | "help" | "hard" | "standard" | "mastery";

/**
 * A class over time: pick a class and the days, then see each student's accuracy and trend, who needs help, the questions
 * the class found hardest and how they did by standard (wave3-plan.md, 3b and 3h). Teachers see the classes they teach; a
 * school admin any class of the school. Signed-in students only: a guest's answers stay in their own game's report.
 */
function Reports() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const params = useSearchParams();
  const initial = defaultRange();
  const classCode = params.get("class") ?? "";
  const from = params.get("from") ?? initial.from;
  const to = params.get("to") ?? initial.to;
  const [classes, setClasses] = useState<ClassGroup[]>(() => myGroups(me));
  const [report, setReport] = useState<ClassReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("students");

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

  // A school admin can open any class of the school: the school report lists them.
  useEffect(() => {
    if (!isSchoolAdmin(me)) return;
    api<SchoolReport>("/api/v1/reports/school").then((s) => {
      const others = s.classes.filter((c) => !me.classes.includes(c.classCode)).map((c) => ({ code: c.classCode, name: c.name }));
      setClasses(byName([...(me.classGroups ?? me.classes.map((code) => ({ code, name: code }))), ...others]));
    })
      .catch(() => undefined);
  }, [me]);

  function set(next: Record<string, string>) {
    const all = new URLSearchParams({ class: classCode, from, to, ...next });
    router.replace("/teacher/reports?" + all.toString(), { scroll: false });
  }

  const chosen = classCode || classes[0]?.code || "";
  const query = rangeQuery({ from, to });
  useEffect(() => {
    if (!chosen) return;
    setReport(null);
    setError(null);
    api<ClassReport>(withQuery("/api/v1/reports/classes/" + encodeURIComponent(chosen), query)).then(setReport)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load this class report."));
  }, [chosen, query]);

  async function download(kind: "csv" | "xlsx") {
    try {
      await downloadFile(withQuery("/api/v1/reports/classes/" + encodeURIComponent(chosen) + "/report." + kind, query),
        (report?.overview.className ?? chosen) + " report." + kind);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not prepare the file. Please try again.");
    }
  }

  if (classes.length === 0) {
    return (
      <div className="stack">
        <PageHeader title={say("Reports")} action={<Link className="btn btn-light" href="/teacher/reports/combine">{say("Combine assignments")}</Link>} />
        <EmptyState icon={ChartColumn} title={say("No class to report on yet")}
                    action={<Link className="btn btn-primary" href="/library"><Play aria-hidden="true" />{say("Host a game")}</Link>}>{say("Reports follow the signed-in students of the classes you teach. Your school's system adds your classes when you sign in.")}</EmptyState>
      </div>
    );
  }

  const o = report?.overview;
  return (
    <div className="stack">
      <PageHeader title={say("Class reports")}
                  description={say("How each class is doing over time, from the games and assignments its signed-in students did.")}
                  action={report && <div className="row" style={{ gap: 8 }}>
                    <Link className="btn btn-light" href="/teacher/reports/combine">{say("Combine assignments")}</Link>
                    <Link className="btn btn-light" href="/teacher/reports/compare">{say("Compare classes")}</Link>
                    {chosen && <Link className="btn btn-light" href={"/teacher/reports/roster/" + encodeURIComponent(chosen)}>{say("Print roster")}</Link>}
                    <button type="button" className="btn btn-light" onClick={() => download("csv")}>{say("Download CSV")}</button>
                    <button type="button" className="btn btn-light" onClick={() => download("xlsx")}>{say("Download Excel")}</button>
                  </div>} />
      <form className="report-filters" onSubmit={(e) => e.preventDefault()}>
        <FloatingSelect id="rep-class" label={say("Group")} value={chosen} onChange={(e) => set({ class: e.target.value })}>
          {classes.map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
        </FloatingSelect>
        <div className="date-presets">
          {DATE_PRESETS.map((p) => (
            <button key={p.value} type="button"
                    className={"btn btn-sm" + (activePreset() === p.value ? " btn-primary" : " btn-light")}
                    onClick={() => pickPreset(p.value)}>{say.known(p.label)}</button>
          ))}
        </div>
        {activePreset() === "custom" && <>
          <FloatingInput id="rep-from" label={say("From")} type="date" floated value={from} max={to}
                         onChange={(e) => e.target.value && set({ from: e.target.value })} />
          <FloatingInput id="rep-to" label={say("To")} type="date" floated value={to} min={from}
                         onChange={(e) => e.target.value && set({ to: e.target.value })} />
        </>}
      </form>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {me.revision && chosen && <ReadyForRevision key={chosen} classCode={chosen} />}
      {!report && !error && <LoadingState label={say("Loading the class report")} />}
      {report && o && (
        <>
          <div className="report-cards">
            <div className="card"><span className="muted">{say("Games and assignments")}</span><strong>{o.totals.sessions}</strong></div>
            <div className="card"><span className="muted">{say("Students who answered")}</span><strong>{o.totals.students}</strong>
              <span className="muted">{say("of {n} in the class", { n: report.students.length })}</span></div>
            <div className="card"><span className="muted">{say("Accuracy")}</span><strong>{o.totals.sessions ? o.totals.percent + "%" : "–"}</strong></div>
            <div className="card"><span className="muted">{say("Need help")}</span><strong>{report.needsHelp.length}</strong>
              <span className="muted">{say("under 50% over their last 5")}</span></div>
          </div>
          {o.totals.sessions === 0 ? (
            <EmptyState title={say("No results in these days")}>{say("Host a game or assign a quiz to this class with \"Only signed-in students\", and each student's answers appear here. Try a longer range if you played earlier.")}</EmptyState>
          ) : (
            <>
              <ClassSummary classCode={chosen} query={query} />
              <ReportTabs tab={tab} setTab={setTab} report={report} classCode={chosen} from={from} to={to}
                          reteach={classReteachPaths(chosen, query)}
                          onError={setError} />
            </>
          )}
        </>
      )}
    </div>
  );
}

function ReportTabs({ tab, setTab, report, classCode, from, to, reteach, onError }: {
  tab: TabId; setTab: (t: TabId) => void; report: ClassReport; classCode: string; from: string; to: string; reteach: ReteachPaths;
  onError: (message: string) => void;
}) {
  const say = useSay();
  const id = useId();
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabs: { id: TabId; label: string }[] = [
    { id: "students", label: "Students (" + report.students.length + ")" },
    { id: "help", label: "Needs help (" + report.needsHelp.length + ")" },
    { id: "hard", label: "Difficult questions (" + report.overview.difficult.length + ")" },
    { id: "standard", label: "By standard (" + report.overview.byStandard.length + ")" },
    { id: "mastery", label: "Mastery by student" },
  ];

  /** Arrow keys move between tabs (the tabs pattern); the panel follows. */
  function keys(e: React.KeyboardEvent, i: number) {
    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = tabs[(to + tabs.length) % tabs.length];
    setTab(next.id);
    refs.current[next.id]?.focus();
  }

  return (
    <div className="stack">
      <div className="tabs" role="tablist" aria-label={say("Class report")}>
        {tabs.map((t, i) => (
          <button key={t.id} id={id + t.id} ref={(el) => { refs.current[t.id] = el; }} type="button" role="tab" aria-selected={tab === t.id}
                  aria-controls={id + "panel"} tabIndex={tab === t.id ? 0 : -1} className={tab === t.id ? "active" : ""}
                  onClick={() => setTab(t.id)} onKeyDown={(e) => keys(e, i)}>{say.known(t.label)}</button>
        ))}
      </div>
      <div id={id + "panel"} role="tabpanel" aria-labelledby={id + tab} className="stack">
        {tab === "students" && <StudentsTable rows={report.students} caption={say("Every student of the class, those who need help first")} />}
        {tab === "help" && (report.needsHelp.length === 0
          ? <EmptyState title={say("Nobody needs help right now")}>{say("No student is under 50% over their last 5 games or assignments in these days.")}</EmptyState>
          : <StudentsTable rows={report.needsHelp} caption={say("Students under 50% over their last five scored games or assignments")} />)}
        {tab === "hard" && <HardQuestions rows={report.overview.difficult} reteach={reteach} onError={onError} />}
        {tab === "standard" && <ByStandard report={report} />}
        {tab === "mastery" && <ClassMasteryPanel classCode={classCode} from={from} to={to} />}
      </div>
    </div>
  );
}

function StudentsTable({ rows, caption }: { rows: StudentRow[]; caption: string }) {
  const say = useSay();
  const cap = useId();
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-labelledby={cap}>
      <table className="sticky-head">
        <caption id={cap} className="sr-only">{caption}</caption>
        <thead>
          <tr><th>{say("Student")}</th><th>{say("Games and assignments")}</th><th>{say("Answers")}</th><th>{say("Accuracy")}</th><th>{say("Last 5")}</th><th>{say("Trend")}</th></tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.userId}>
              <th scope="row"><Link href={"/teacher/reports/students/" + s.userId}>{s.name}</Link>
                {s.hasAdjustment && <> <span className="chip" title={say("Has an adjustment set")}>{say("Accommodation")}</span></>}
                {s.needsHelp && <> <span className="chip chip-danger">{say("Needs help")}</span></>}</th>
              <td>{s.sessions}</td>
              <td>{s.answers}</td>
              <td>{s.sessions ? <span className={"chip chip-" + percentTone(s.percent)}>{s.percent}%</span> : <span className="muted">{say("No answers yet")}</span>}</td>
              <td>{s.sessions ? s.recentPercent + "%" : "–"}</td>
              <td><Trend values={s.trend} label={say("Accuracy of {name}", { name: s.name })} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type ReteachPaths = ReturnType<typeof classReteachPaths>;

function HardQuestions({ rows, reteach, onError }: { rows: QuestionAccuracy[]; reteach: ReteachPaths; onError: (message: string) => void }) {
  const say = useSay();
  const hint = useId();
  if (rows.length === 0) {
    return <EmptyState title={say("No difficult questions")}>{say("No question was under 35% fully right, with at least two answers, in these days.")}</EmptyState>;
  }
  return (
    <>
      <div className="row reteach-row">
        <ReteachButton path={reteach.reteach} hard={rows.length} onError={onError} describedBy={hint} />
        <AiReteachButton path={reteach.aiReteach} hard={rows.length} onError={onError} />
        <span id={hint} className="muted">{say(rows.length === 1 ? "Copies this question into a new draft quiz, or AI drafts new ones like it for you to review in AI Studio (that uses your school's AI provider)." : "Copies these {n} questions into a new draft quiz, or AI drafts new ones like them for you to review in AI Studio (that uses your school's AI provider).", { n: rows.length })}</span>
      </div>
      <ol className="question-list">
        {rows.map((q) => <HardQuestion key={q.questionId} q={q} />)}
      </ol>
    </>
  );
}

function HardQuestion({ q }: { q: QuestionAccuracy }) {
  const say = useSay();
  return (
    <li className="card stack" style={{ gap: 8 }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong><bdi>{q.text}</bdi></strong>
        <span className="row" style={{ gap: 6 }}>
          <span className="chip">{say.known(QTYPE_LABEL[q.type as QType]) ?? say.known(q.type)}</span>
          <span className="chip chip-danger">{say("{percentRight}% fully right", { percentRight: q.percentRight })}</span>
        </span>
      </div>
      <p className="muted">{say("{answered} in these days", { answered: say.known(countOf(q.answered, "answer")) })}</p>
      {q.sources.length > 0 && (
        <p className="muted">{say("Asked in:")}{" "}
          {q.sources.map((s, i) => {
            const href = sourceLink(s);
            const text = say(s.source === "GAME" ? "{title} (game, {date})" : "{title} (assignment, {date})", { title: s.title, date: new Date(s.at).toLocaleDateString(pageTag()) });
            return <span key={i}>{i > 0 && ", "}{href ? <Link href={href}>{text}</Link> : text}</span>;
          })}
        </p>
      )}
    </li>
  );
}

function ByStandard({ report }: { report: ClassReport }) {
  const say = useSay();
  const rows = report.overview.byStandard;
  if (rows.length === 0) {
    return (
      <EmptyState title={say("No standards in these results")}>{say("Add a standard code to your questions in the quiz editor, and this tab shows how the class did on each code. Quizzes from the library already carry theirs.")}</EmptyState>
    );
  }
  return (
    <div className="stack">
      {rows.map((s) => (
        <details key={s.standard} className="card standard-row">
          <summary>
            <strong>{s.standard}</strong>
            <span className={"chip chip-" + percentTone(s.percentRight)}>{say("{percentRight}% fully right", { percentRight: s.percentRight })}</span>
            <span className="muted">{say.known(countOf(s.answered, "answer"))} · {say.known(countOf(s.questions.length, "question"))}</span>
          </summary>
          <ul className="standard-questions">
            {s.questions.map((q) => (
              <li key={q.questionId}><span><bdi>{q.text}</bdi></span> <span className="muted">{q.percentRight}% · {say.known(countOf(q.answered, "answer"))}</span></li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
