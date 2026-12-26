"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { ChevronDown, Info, ListTree, Sparkles } from "lucide-react";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { LoadingState } from "@/components/ui/States";

interface CourseRow {
  courseId: string;
  grade: number;
  subject: string;
  name: string;
  /** Quizzes; activities are counted apart. */
  published: number;
  activities: number;
  hidden: number;
}

interface RunRow {
  runId: string;
  kind: "BANK_LOAD" | "SYLLABUS" | "QUIZZES" | "ACTIVITIES" | "RECHECK";
  mode: "LIVE" | "SAMPLE" | "NONE";
  status: string;
  phase: string | null;
  course: string | null;
  target: number | null;
  requested: number;
  published: number;
  estimateUsd: number | null;
  budgetUsd: number | null;
  costUsd: number;
  startedBy: string | null;
  createdAt: string;
  finishedAt: string | null;
  error: string | null;
}

interface Overview {
  enabled: boolean;
  writer: "LIVE" | "SAMPLE";
  canGenerate: boolean;
  defaultBudgetUsd: number;
  courses: CourseRow[];
  runs: RunRow[];
  openReports: number;
}

interface UnitRow {
  unitId: string;
  position: number;
  title: string;
  removed: boolean;
  quizzes: number;
  benchmarks: { code: string; description: string | null; sourceUrl: string | null }[];
}

interface ItemRow {
  itemId: string;
  unit: string | null;
  status: string;
  attempt: number;
  kept: number;
  dropped: number;
  quizTitle: string | null;
  reason: string | null;
}

interface ReportRow {
  questionId: string;
  question: string;
  quizTitle: string;
  course: string;
  grade: number;
  hidden: boolean;
  reports: number;
  reasons: string[];
  notes: string[];
  schools: string[];
  lastAt: string;
}

type Kind = "SYLLABUS" | "QUIZZES" | "ACTIVITIES" | "RECHECK";

/** What is about to start, waiting for "Start" after its estimate. */
interface Pending {
  kind: Kind;
  courseId: string | null;
  label: string;
  target: number;
  budget: number;
  estimate: { quizzes: number; usd: number; mode: string } | null;
}

const REASON_WORDS: Record<string, string> = {
  WRONG_ANSWER: "wrong answer", UNCLEAR: "unclear", NOT_SUITABLE: "not suitable", OTHER: "other",
};

const RUN_WORDS: Record<string, string> = {
  BANK_LOAD: "Question bank loaded", SYLLABUS: "Syllabus map", QUIZZES: "Quizzes", ACTIVITIES: "Activities", RECHECK: "Bank re-check",
};

function message(e: unknown): string {
  return e instanceof ApiError ? e.message : "That did not work. Please try again.";
}

/** A run's status in words, as a chip: done, failed, cancelled, waiting or running. */
const RUN_STATUS: Record<string, { label: string; tone: string }> = {
  QUEUED: { label: "Queued", tone: "chip" }, RUNNING: { label: "Running", tone: "chip" }, DONE: { label: "Done", tone: "chip chip-ok" },
  FAILED: { label: "Failed", tone: "chip chip-danger" }, CANCELLED: { label: "Cancelled", tone: "chip chip-warn" },
};

function money(n: number | null | undefined): string {
  return n == null ? "–" : "$" + Number(n).toFixed(2);
}

/**
 * The platform console's Library tab: what the shared library holds per grade and course, making syllabus maps and
 * quizzes (each run shows its estimate first and stops at its budget), the bank load ($0), and reported questions.
 */
export function LibraryConsole({ onError, onNotice }: { onError: (m: string | null) => void; onNotice: (m: string | null) => void }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [reports, setReports] = useState<ReportRow[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [openCourse, setOpenCourse] = useState<string | null>(null);
  const [openRun, setOpenRun] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Overview>("/api/v1/platform/library").then(setOverview).catch((e: unknown) => onError(message(e)));
    api<ReportRow[]>("/api/v1/platform/library/reports").then(setReports).catch((e: unknown) => onError(message(e)));
  }, [onError]);
  useEffect(load, [load]);

  // While a run is going, look again every few seconds.
  const running = overview?.runs.some((r) => r.status === "QUEUED" || r.status === "RUNNING") ?? false;
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      api<Overview>("/api/v1/platform/library").then(setOverview).catch(() => undefined);
    }, 5000);
    return () => window.clearInterval(t);
  }, [running]);

  async function prepare(kind: Kind, courseId: string | null, label: string) {
    if (!overview) return;
    const p: Pending = { kind, courseId, label, target: 5, budget: Number(overview.defaultBudgetUsd), estimate: null };
    setPending(p);
    onError(null);
    await estimate(p);
  }

  async function estimate(p: Pending) {
    try {
      const e = await api<{ quizzes: number; usd: number; mode: string }>("/api/v1/platform/library/estimate", {
        method: "POST", body: { kind: p.kind, courseId: p.courseId, target: p.target },
      });
      setPending({ ...p, estimate: e });
    } catch (e) {
      onError(message(e));
    }
  }

  async function start() {
    if (!pending) return;
    setBusy("start");
    onError(null);
    onNotice(null);
    try {
      const runs = await api<RunRow[]>("/api/v1/platform/library/runs", {
        method: "POST",
        body: { kind: pending.kind, courseId: pending.courseId, target: pending.target, budgetUsd: pending.budget },
      });
      onNotice(`${runs.length === 1 ? "1 run" : runs.length + " runs"} started. They move on about once a minute.`);
      setPending(null);
      load();
    } catch (e) {
      onError(message(e));
    }
    setBusy(null);
  }

  async function loadBank() {
    setBusy("bank");
    onError(null);
    onNotice(null);
    try {
      const r = await api<{ quizzes: number; questions: number; skipped: number; corrected: number; refused: string[] }>("/api/v1/platform/library/bank-load", { method: "POST" });
      onNotice(`Question bank loaded: ${r.quizzes} new quizzes (${r.questions} questions); ${r.corrected} corrected; ${r.skipped} were already in the library.`);
      if (r.refused.length) onError("Left out: " + r.refused.join(" · "));
      load();
    } catch (e) {
      onError(message(e));
    }
    setBusy(null);
  }

  async function cancel(r: RunRow) {
    setBusy(r.runId);
    onError(null);
    try {
      await api("/api/v1/platform/library/runs/" + r.runId + "/cancel", { method: "POST" });
      onNotice("Run cancelled.");
      load();
    } catch (e) {
      onError(message(e));
    }
    setBusy(null);
  }

  async function resolve(r: ReportRow, resolution: "KEPT" | "RETIRED") {
    setBusy(r.questionId);
    onError(null);
    onNotice(null);
    try {
      setReports(await api<ReportRow[]>("/api/v1/platform/library/questions/" + r.questionId + "/resolve", {
        method: "POST", body: { resolution },
      }));
      onNotice(resolution === "KEPT" ? "The question is shown again in every school." : "The question stays hidden until it's replaced.");
      load();
    } catch (e) {
      onError(message(e));
    }
    setBusy(null);
  }

  if (!overview) return <LoadingState label="Loading the library" />;
  const published = overview.courses.reduce((n, c) => n + c.published, 0);
  const hidden = overview.courses.reduce((n, c) => n + c.hidden, 0);
  const sample = overview.writer === "SAMPLE";

  return (
    <div className="stack">
      <section className="card stack" aria-labelledby="lib-summary">
        <div className="con-split">
          <h2 id="lib-summary">Library (FLVS)</h2>
          {overview.enabled
            ? <span className="chip chip-ok">Teachers see it now</span>
            : <span className="chip chip-warn">Switched off: teachers don&apos;t see it yet (ISQUIZ_LIBRARY_ENABLED)</span>}
        </div>
        <div className="con-stats con-stats-sm" role="group" aria-label="What the library holds">
          <div className="con-stat"><span className="con-stat-label">Published quizzes</span><strong className="con-stat-value">{published}</strong></div>
          <div className="con-stat"><span className="con-stat-label">Courses</span><strong className="con-stat-value">{overview.courses.length}</strong></div>
          <div className="con-stat"><span className="con-stat-label">Hidden while fixed</span><strong className="con-stat-value">{hidden}</strong></div>
        </div>
        {sample ? (
          <div className="alert">
            <Info aria-hidden="true" />
            <span>
              Writer: <strong>stand-in (no AI, $0)</strong>. Runs write sample quizzes marked &ldquo;Sample&rdquo;, for testing.
              {!overview.canGenerate && " They're switched off here (ISQUIZ_LIBRARY_ALLOW_SAMPLE)."} Set ANTHROPIC_API_KEY on the server for real quizzes.
            </span>
          </div>
        ) : (
          <p className="muted">Writer: <strong>Claude</strong>. Every run shows its estimate first and stops at its budget.</p>
        )}
        <div className="row con-tight">
          <button type="button" className="btn btn-light" onClick={loadBank} disabled={busy !== null}>
            {busy === "bank" ? "Loading…" : "Load the question bank ($0)"}
          </button>
          {overview.canGenerate && (
            <>
              <button type="button" className="btn btn-light" disabled={busy !== null}
                      onClick={() => prepare("QUIZZES", null, "Quizzes for every course with a map")}>
                <Sparkles aria-hidden="true" />Fill every course
              </button>
              <MoreMenu label="More library runs">
                <button type="button" disabled={busy !== null}
                        onClick={() => prepare("SYLLABUS", null, "Syllabus maps for every course")}>
                  <ListTree aria-hidden="true" />Make every syllabus map
                </button>
                <button type="button" disabled={busy !== null}
                        onClick={() => prepare("ACTIVITIES", null, "Activities for every course with a map")}>
                  <Sparkles aria-hidden="true" />Fill every course with activities
                </button>
                {!sample && (
                  <button type="button" disabled={busy !== null}
                          onClick={() => prepare("RECHECK", null, "Re-check the bank's quizzes")}>
                    <ListTree aria-hidden="true" />Re-check the bank
                  </button>
                )}
              </MoreMenu>
            </>
          )}
        </div>
        {pending && (
          <form className="card stack library-start" aria-labelledby="lib-start"
                onSubmit={(e) => { e.preventDefault(); start(); }}>
            <h3 id="lib-start">{pending.label}</h3>
            <div className="con-find">
              {(pending.kind === "QUIZZES" || pending.kind === "ACTIVITIES") && (
                <FloatingInput id="lib-target"
                               label={pending.kind === "ACTIVITIES" ? "Activities per course" : "Quizzes per course"}
                               type="number" min={1} max={100} value={pending.target}
                               onChange={(e) => setPending({ ...pending, target: Number(e.target.value), estimate: null })}
                               onBlur={() => estimate(pending)} />
              )}
              <FloatingInput id="lib-budget" label="Budget per run (US$)"
                             type="number" min={0.01} max={500} step={0.01} value={pending.budget}
                             onChange={(e) => setPending({ ...pending, budget: Number(e.target.value) })} />
            </div>
            <p aria-live="polite">
              {pending.estimate
                ? <>Estimate: <strong>{money(pending.estimate.usd)}</strong>
                  {pending.kind !== "SYLLABUS" && <> for {pending.estimate.quizzes} {pending.kind === "ACTIVITIES" ? "activities" : "quizzes"}</>}
                  {pending.estimate.mode === "SAMPLE" && " (pretend cost: the stand-in spends nothing)"}.</>
                : "Working out the estimate…"}
            </p>
            <div className="row con-tight">
              <button type="submit" className="btn btn-primary" disabled={busy !== null || !pending.estimate}>
                {busy === "start" ? "Starting…" : "Start"}
              </button>
              <button type="button" className="btn btn-light" onClick={() => setPending(null)}>Cancel</button>
            </div>
          </form>
        )}
      </section>

      <section className="card stack" aria-labelledby="lib-runs">
        <h2 id="lib-runs">Runs</h2>
        {overview.runs.length === 0 && <p className="muted">Nothing has run yet.</p>}
        {overview.runs.length > 0 && (
          <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="lib-runs-caption">
            <table>
              <caption id="lib-runs-caption" className="sr-only">Library runs, newest first</caption>
              <thead>
                <tr>
                  <th scope="col">When</th><th scope="col">What</th><th scope="col">Status</th><th scope="col" className="num">Made</th>
                  <th scope="col" className="num">Cost</th><th scope="col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {overview.runs.map((r) => {
                  const open = r.status === "QUEUED" || r.status === "RUNNING";
                  const st = RUN_STATUS[r.status] ?? { label: r.status.toLowerCase(), tone: "chip" };
                  return (
                    <tr key={r.runId}>
                      <td className="con-nowrap">{new Date(r.createdAt).toLocaleString()}</td>
                      <td>
                        {RUN_WORDS[r.kind] ?? r.kind}{r.course && <> · {r.course}</>}
                        {r.mode === "SAMPLE" && <> <span className="chip chip-warn">stand-in</span></>}
                      </td>
                      <td>
                        <span className={st.tone}>{st.label}</span>{open && r.phase && <span className="muted"> · {r.phase === "DRAFT" ? "drafting" : "checking"}</span>}
                        {r.error && <span className="con-sub">{r.error}</span>}
                      </td>
                      <td className="num">{r.kind === "QUIZZES" || r.kind === "ACTIVITIES" || r.kind === "BANK_LOAD" || r.kind === "RECHECK" ? <>{r.published}{r.requested > 0 && <> of {r.requested}</>}</> : r.kind === "SYLLABUS" ? <>{r.published} units</> : ""}</td>
                      <td className="num con-nowrap">{money(r.costUsd)}{r.budgetUsd != null && <span className="muted"> of {money(r.budgetUsd)}</span>}</td>
                      <td>
                        <div className="con-actions">
                          {(r.kind === "QUIZZES" || r.kind === "ACTIVITIES" || r.kind === "RECHECK") && (
                            <button type="button" className="btn btn-light btn-sm" aria-expanded={openRun === r.runId}
                                    onClick={() => setOpenRun(openRun === r.runId ? null : r.runId)}>Details</button>
                          )}
                          {open && <button type="button" className="btn btn-ghost btn-sm" disabled={busy !== null} onClick={() => cancel(r)}>Cancel<span className="sr-only"> the run</span></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {openRun && <RunItems runId={openRun} onError={onError} />}
      </section>

      <section className="card stack" aria-labelledby="lib-reports">
        <div className="con-split">
          <h2 id="lib-reports">Reported questions</h2>
          <span className={overview.openReports > 0 ? "chip chip-warn" : "chip chip-ok"}>{overview.openReports} open</span>
        </div>
        {!reports && <LoadingState />}
        {reports && reports.length === 0 && <p className="muted">No open reports.</p>}
        {reports && reports.length > 0 && (
          <ul className="con-rows">
            {reports.map((r) => (
              <li key={r.questionId}>
                <div>
                  <strong>{r.question}</strong>
                  <span className="muted">
                    {r.quizTitle} · {gradeLabel(r.grade)} · {r.course} · {r.reports} {r.reports === 1 ? "report" : "reports"}
                    {" "}({r.reasons.map((x) => REASON_WORDS[x] ?? x).join(", ")}) from {r.schools.join(", ")}
                  </span>
                  {r.notes.length > 0 && <span>“{r.notes[0]}”{r.notes.length > 1 && <span className="muted"> and {r.notes.length - 1} more notes</span>}</span>}
                  {r.hidden && <span className="chip chip-warn">Hidden from every school</span>}
                </div>
                <div className="row con-tight">
                  <button type="button" className="btn btn-light btn-sm" disabled={busy !== null} onClick={() => resolve(r, "KEPT")}>
                    Keep<span className="sr-only">: the question is fine</span>
                  </button>
                  <button type="button" className="btn btn-light btn-sm" disabled={busy !== null} onClick={() => resolve(r, "RETIRED")}>
                    Retire<span className="sr-only">: keep it hidden</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card stack" aria-labelledby="lib-courses">
        <h2 id="lib-courses">Courses</h2>
        <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="lib-courses-caption">
          <table>
            <caption id="lib-courses-caption" className="sr-only">Library courses by grade</caption>
            <thead>
              <tr>
                <th scope="col">Grade</th><th scope="col">Course</th><th scope="col">Subject</th><th scope="col" className="num">Quizzes</th>
                <th scope="col" className="num">Activities</th><th scope="col" className="num">Hidden</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {overview.courses.map((c) => (
                <Fragment key={c.courseId}>
                <tr>
                  <td>{gradeLabel(c.grade)}</td>
                  <td>{c.name}</td>
                  <td>{c.subject}</td>
                  <td className="num">{c.published}</td>
                  <td className="num">{c.activities}</td>
                  <td className="num">{c.hidden ? <span className="chip chip-warn">{c.hidden}</span> : ""}</td>
                  <td>
                    <div className="con-actions">
                      <button type="button" className="btn btn-light btn-sm" aria-expanded={openCourse === c.courseId}
                              onClick={() => setOpenCourse(openCourse === c.courseId ? null : c.courseId)}>
                        Map<span className="sr-only"> of {c.name}</span>
                        <ChevronDown aria-hidden="true" />
                      </button>
                      {overview.canGenerate && (
                        <MoreMenu label={"More for " + c.name}>
                          <button type="button" disabled={busy !== null}
                                  onClick={() => prepare("SYLLABUS", c.courseId, "Syllabus map: " + c.name)}>
                            <ListTree aria-hidden="true" />Make map
                          </button>
                          <button type="button" disabled={busy !== null}
                                  onClick={() => prepare("QUIZZES", c.courseId, "Quizzes: " + gradeLabel(c.grade) + " · " + c.name)}>
                            <Sparkles aria-hidden="true" />Quizzes
                          </button>
                          <button type="button" disabled={busy !== null}
                                  onClick={() => prepare("ACTIVITIES", c.courseId, "Activities: " + gradeLabel(c.grade) + " · " + c.name)}>
                            <Sparkles aria-hidden="true" />Activities
                          </button>
                        </MoreMenu>
                      )}
                    </div>
                  </td>
                </tr>
                {openCourse === c.courseId && (
                  <tr className="con-detail-row">
                    <td colSpan={7}><CourseMap courseId={c.courseId} onError={onError} /></td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

/** A course's syllabus map: units with their benchmarks. A removed unit gets no new quizzes. */
function CourseMap({ courseId, onError }: { courseId: string; onError: (m: string | null) => void }) {
  const [units, setUnits] = useState<UnitRow[] | null>(null);
  const [name, setName] = useState("");

  const load = useCallback(() => {
    api<{ course: CourseRow; units: UnitRow[] }>("/api/v1/platform/library/courses/" + courseId)
      .then((d) => { setUnits(d.units); setName(d.course.name); })
      .catch((e: unknown) => onError(message(e)));
  }, [courseId, onError]);
  useEffect(load, [load]);

  async function toggle(u: UnitRow) {
    try {
      await api("/api/v1/platform/library/units/" + u.unitId + (u.removed ? "/restore" : "/remove"), { method: "POST" });
      load();
    } catch (e) {
      onError(message(e));
    }
  }

  if (!units) return <LoadingState label="Loading the map" />;
  const mapped = units.filter((u) => u.benchmarks.some((b) => b.description));
  return (
    <div className="stack" aria-label={"Syllabus map of " + name} role="region">
      <h3>{name}: syllabus map</h3>
      {mapped.length === 0 && <p className="muted">No map yet: only the bank&apos;s standards. Make the map first.</p>}
      <ol className="library-map">
        {mapped.map((u) => (
          <li key={u.unitId} className={u.removed ? "removed" : undefined}>
            <div className="con-split">
              <strong>{u.title}</strong>
              <span className="row con-tight">
                <span className="muted">{u.quizzes} quizzes</span>
                {u.removed && <span className="chip">Removed</span>}
                <button type="button" className="btn btn-light btn-sm" onClick={() => toggle(u)}>
                  {u.removed ? "Restore" : "Remove"}<span className="sr-only"> unit {u.title}</span>
                </button>
              </span>
            </div>
            <ul>
              {u.benchmarks.map((b) => (
                <li key={b.code}>
                  <code>{b.code}</code> {b.description}
                  {b.sourceUrl && <> · <a href={b.sourceUrl} target="_blank" rel="noopener noreferrer">source</a></>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** One run's quizzes: rounds used, questions kept and dropped, and the latest reason a question was dropped. */
function RunItems({ runId, onError }: { runId: string; onError: (m: string | null) => void }) {
  const [items, setItems] = useState<ItemRow[] | null>(null);

  useEffect(() => {
    api<{ items: ItemRow[] }>("/api/v1/platform/library/runs/" + runId).then((d) => setItems(d.items))
      .catch((e: unknown) => onError(message(e)));
  }, [runId, onError]);

  if (!items) return <LoadingState label="Loading the run" />;
  if (items.length === 0) return <p className="muted">This run has no quizzes yet.</p>;
  return (
    <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="lib-items-caption">
      <table>
        <caption id="lib-items-caption" className="sr-only">Quizzes in this run</caption>
        <thead>
          <tr>
            <th scope="col">Unit</th><th scope="col">Status</th><th scope="col" className="num">Round</th>
            <th scope="col" className="num">Kept</th><th scope="col" className="num">Dropped</th><th scope="col">Quiz or last reason</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.itemId}>
              <td>{i.unit ?? "–"}</td>
              <td>{i.status.toLowerCase().replace(/_/g, " ")}</td>
              <td className="num">{i.attempt}</td>
              <td className="num">{i.kept}</td>
              <td className="num">{i.dropped}</td>
              <td>{i.quizTitle ?? <span className="muted">{i.reason ?? ""}</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
