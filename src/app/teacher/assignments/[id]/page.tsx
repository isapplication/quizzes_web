"use client";

import { groupName, myGroups } from "@/lib/classGroups";
import { pageTag } from "@/lib/pageTag";
import { SkillReport } from "@/components/skill/SkillReport";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ScanLine } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { QuestionResult } from "@/components/QuestionResult";
import { partGroups } from "@/lib/questionParts";
import { api, ApiError } from "@/lib/api";
import { AssignmentResults, AssignmentSummary, goalText, rightText, scheduleText } from "@/lib/assignments";
import { focusText } from "@/lib/focusCheck";
import { GradeCell } from "@/components/GradeCell";
import { workList } from "@/lib/workNote";
import { DrawAdmin } from "@/components/DrawAdmin";
import { TimeLimitAdmin } from "@/components/TimeLimitAdmin";
import { MiniGameAdmin } from "@/components/MiniGameAdmin";
import { VersionsAdmin } from "@/components/VersionsAdmin";
import { DiscussionAdmin } from "@/components/DiscussionAdmin";
import { RecordingView } from "@/components/RecordingView";
import { missingText } from "@/lib/recordingRequired";
import { ScheduleBox } from "@/components/ScheduleBox";
import { gameTitle, isPuzzle, reportText } from "@/lib/arcade";
import { puzzleResultText } from "@/lib/soloPuzzle";
import { HowToPlay } from "@/components/HowToPlay";
import { arcadeHowTo, arcadeScenes } from "@/lib/howToPlay";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { ReportActions } from "@/components/ReportActions";
import { hardQuestions } from "@/lib/reports";
import { ShareLinks } from "@/components/ShareLinks";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { toast } from "@/components/ui/Toast";
import { useSay } from "@/lib/say";
import { useMe } from "@/lib/me";

/** Not open yet because its open time is still ahead (gap 2). */
function opening(a: AssignmentSummary): boolean {
  return !!a.opensAt && new Date(a.opensAt) > new Date();
}

export default function AssignmentResultsRoute() {
  return (
    <AppFrame>
      <Results />
    </AppFrame>
  );
}

/** Who has done an assignment and how, and how each question went. */
function Results() {
  const say = useSay();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const me = useMe();
  const [results, setResults] = useState<AssignmentResults | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const [duplicating, setDuplicating] = useState(false);
  const [duplicateClass, setDuplicateClass] = useState("");
  const [assigningAgain, setAssigningAgain] = useState(false);

  const load = useCallback(() => {
    api<AssignmentResults>("/api/v1/assignments/" + id + "/results").then(setResults)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the results."));
  }, [id]);
  useEffect(load, [load]);

  async function close() {
    const ok = await confirm({
      title: "Close this assignment?", message: "Nobody can start or carry on after that. The results stay.",
      confirmLabel: "Close assignment",
    });
    if (!ok) return;
    try {
      await api<AssignmentSummary>("/api/v1/assignments/" + id + "/close", { method: "POST" });
      toast(say("The assignment is closed."));
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not close the assignment.");
    }
  }

  async function duplicate() {
    if (!duplicateClass) return;
    setDuplicating(true);
    setError(null);
    try {
      const made = await api<AssignmentSummary>("/api/v1/assignments/" + id + "/duplicate", {
        method: "POST", body: { classCode: duplicateClass },
      });
      toast(say("Duplicated to {batch}.", { batch: groupName(made) }));
      router.push("/teacher/assignments/" + made.assignmentId);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not duplicate this assignment.");
    } finally {
      setDuplicating(false);
    }
  }

  /**
   * New gaps run N40: one click, on a finished assignment, to assign the same quiz again to the same class with
   * a fresh week-long due date — reusing the existing duplicate (N34) and schedule endpoints rather than adding
   * new backend behaviour.
   */
  async function assignAgain() {
    if (!a.classCode) return;
    setAssigningAgain(true);
    setError(null);
    try {
      const made = await api<AssignmentSummary>("/api/v1/assignments/" + id + "/duplicate", {
        method: "POST", body: { classCode: a.classCode },
      });
      const dueAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
      await api("/api/v1/assignments/" + made.assignmentId + "/schedule", {
        method: "POST", body: { opensAt: null, dueAt, allowLate: false },
      });
      toast(say("Assigned again, due in a week."));
      router.push("/teacher/assignments/" + made.assignmentId);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not assign this again.");
    } finally {
      setAssigningAgain(false);
    }
  }

  async function copy(link: string) {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  if (error && !results) return <ErrorState message={say.known(error)} />;
  if (!results) return <LoadingState label={say("Loading the results")} />;
  const a = results.assignment;
  const done = results.attempts.filter((t) => t.finishedAt).length;
  // A story of pages only has nothing to mark: who finished is all there is to see.
  const noMarks = a.story === true && results.attempts.every((t) => t.scored === 0);

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title={a.title}
                  description={<>{a.classCode ? say("Batch: {batch}", { batch: groupName(a) }) : say("Anyone with the link")}
                    {a.requireSignIn && " " + say("· signed-in students only")}
                    {" · "}{a.open ? say("Open") : opening(a) ? say("Not open yet") : say("Closed")}
                    {" · "}{say.known(scheduleText(a))}{a.redemption ? " " + say("· second chance") : a.practice && " " + say("· practice")}
                    {goalText(a) && <> · {say.known(goalText(a))}</>}</>}
                  action={a.open ? <button type="button" className="btn btn-light" onClick={close}>{say("Close it")}</button>
                    : (!opening(a) && a.classCode) ? <button type="button" className="btn btn-primary" disabled={assigningAgain} onClick={assignAgain}>
                        {assigningAgain ? say("Assigning…") : say("Assign again")}
                      </button> : undefined} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {results.attempts.length > 0 && (
        <ReportActions filePath={{ csv: "/api/v1/assignments/" + id + "/results.csv", xlsx: "/api/v1/assignments/" + id + "/results.xlsx" }}
                       fileName={a.title} reteachPath={"/api/v1/assignments/" + id + "/reteach"}
                       aiReteachPath={"/api/v1/assignments/" + id + "/reteach-ai"}
                       hard={hardQuestions(results.questions).length} onError={setError} />
      )}
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <input type="text" readOnly value={a.link} aria-label={say("Assignment link")} style={{ flex: "1 1 260px", minWidth: 0 }}
               onFocus={(e) => e.target.select()} />
        <button type="button" className="btn btn-light" onClick={() => copy(a.link)}>{copied ? say("Copied") : say("Copy link")}</button>
      </div>
      {a.open && <ShareLinks link={a.link} />}
      {/* Beside the link itself: how the game the students open actually runs. */}
      {a.game && a.game !== "NONE"
        && <HowToPlay game={gameTitle(a.game)} how={arcadeHowTo(a.game, a.breakEvery ?? 3)}
                      scenes={arcadeScenes(a.game, a.breakEvery ?? 3)} folded />}
      {me.classes.length > 0 && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <label htmlFor="duplicate-class">{say("Duplicate to another batch")}</label>
          <select id="duplicate-class" value={duplicateClass} onChange={(e) => setDuplicateClass(e.target.value)}>
            <option value="">{say("Choose a batch…")}</option>
            {myGroups(me).map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
          </select>
          <button type="button" className="btn btn-light" disabled={!duplicateClass || duplicating} onClick={duplicate}>
            {duplicating ? say("Duplicating…") : say("Duplicate")}
          </button>
        </div>
      )}
      <ScheduleBox key={a.opensAt + "|" + a.dueAt + "|" + a.allowLate + "|" + a.closedAt} a={a}
                   onSaved={() => { toast(say("The schedule is saved.")); load(); }} />
      {!a.story && <DrawAdmin assignmentId={id} />}
      {!a.story && <TimeLimitAdmin assignmentId={id} />}
      {!a.testMode && !a.story && <MiniGameAdmin assignmentId={id} />}
      {a.classCode && !a.story && <VersionsAdmin assignmentId={id} />}
      {a.classCode && !a.story && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <Link className="btn btn-light" href={"/teacher/assignments/" + id + "/paper"}><ScanLine aria-hidden="true" />{say("Paper answer sheets")}</Link>
          <span className="muted">{say("Print a sheet for each student and read the answers with a camera.")}</span>
        </div>
      )}
      <DiscussionAdmin assignmentId={id} allowed={!a.handIn && !a.testMode} />
      <div className="report-cards">
        <div className="card"><span className="muted">{say("Started")}</span><strong>{results.attempts.length}</strong></div>
        <div className="card"><span className="muted">{say("Finished")}</span><strong>{a.story && results.classSize ? say("{n} of {total}", { n: done, total: results.classSize }) : done}</strong></div>
      </div>

      <h2>{say("Students")}</h2>
      {results.attempts.length === 0 ? (
        <EmptyState title={say("Nobody has started yet")}>{say("Share the link")}{a.classCode && <>{say(", or tell the students of {batch} to look on their home page", { batch: groupName(a) })}</>}.</EmptyState>
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="attempts-caption">
          <table className="sticky-head">
            <caption id="attempts-caption" className="sr-only">{say("Students and their scores")}</caption>
            <thead><tr><th>{say("Name")}</th>{!noMarks && <><th>{say("Score")}</th><th>{say("Right")}{a.practice && " " + say("(first try)")}</th></>}
              {a.practice && <th>{a.redemption ? say("Right by the second try") : say("Right by the third try")}</th>}
              {a.practice && <th>{say("Retries")}</th>}
              {a.game && a.game !== "NONE" && <th>{say.known(gameTitle(a.game))}</th>}{a.testMode && <th>{say("Page focus")}</th>}<th>{say("Answered")}</th><th>{say("Finished")}</th></tr></thead>
            <tbody>
              {results.attempts.map((t, i) => (
                <tr key={i}>
                  <td>{t.name} {t.guest && <span className="chip">{say("Guest")}</span>}{t.onPaper && <span className="chip">{say("On paper")}</span>}
                    {workList(t.work).length > 0 && (
                      <details className="work-notes">
                        <summary>{say("Their working ({n})", { n: workList(t.work).length })}</summary>
                        <ul>{workList(t.work).map(([n, text]) => <li key={n}><strong>{say("Question {n}:", { n })}</strong> {say.known(text)}</li>)}</ul>
                      </details>
                    )}
                    {t.attemptId && t.recordings && <RecordingView assignmentId={id} attemptId={t.attemptId} recordings={t.recordings} onChanged={load} />}
                    {missingText(t.recordingsMissing) && <span className="chip chip-warn">{say.known(missingText(t.recordingsMissing))}</span>}</td>
                  {!noMarks && <><td>{t.attemptId && t.finishedAt
                    ? <GradeCell assignmentId={id} attemptId={t.attemptId} name={t.name} score={t.score} earnedScore={t.earnedScore}
                                 note={t.teacherNote} onSaved={() => { toast(say("The score is saved.")); load(); }} />
                    : t.score}</td>
                  <td>{say.known(rightText(t, say)) ?? <span className="muted">{say("Nothing to mark")}</span>}</td></>}
                  {a.practice && <td>{t.rightInTheEnd ?? t.correct}{t.scored ? " " + say("of {scored}", { scored: t.scored }) : ""}</td>}
                  {a.practice && <td>{t.retries ? <span className="chip chip-warn" title={say("A struggle signal: how many times a question came back and was answered again.")}>{t.retries}</span> : 0}</td>}
                  {a.game && a.game !== "NONE" && <td>{isPuzzle(a.game) ? puzzleResultText(a.game, t.built ?? 0, t.builtOf ?? 0, say)
                    : say.known(reportText(t.built, t.builtOf ?? 8, a.game).replace(gameTitle(a.game) + ": ", ""))}</td>}
                  {a.testMode && <td>{say.known(focusText(true, t.focusLost))}{(t.focusLost ?? 0) > 0 && <> <span className="chip chip-warn">{say("Check")}</span></>}</td>}
                  <td>{say("{answered} of {questions}", { answered: t.answered, questions: t.questions })}</td>
                  <td>{t.finishedAt ? new Date(t.finishedAt).toLocaleString(pageTag()) : <span className="muted">{say("Not yet")}</span>}
                    {t.late && <> <span className="chip chip-warn" title={t.lateNote ?? undefined}>{say("Late")}{t.lateNote ? ": " + t.lateNote : ""}</span></>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SkillReport students={results.attempts} questions={results.questions} />
      <h2>{say("Questions")}</h2>
      {partGroups(results.questions).length > 0 && (
        <div className="card stack" style={{ gap: 6 }}>
          <strong>{say("Multi-part questions")}</strong>
          <ul>
            {partGroups(results.questions).map((g) => (
              <li key={g.numbers[0]}>{say("Questions {numbers} to {n} ({n2} parts):", { numbers: g.numbers[0], n: g.numbers[g.numbers.length - 1], n2: g.numbers.length })}{" "}
                {g.answered === 0 ? <span className="muted">{say("no answers yet")}</span> : <>{say("{right} of {answered} part answers right, {percent}%", { right: g.right, answered: g.answered, percent: g.percent })}</>}</li>
            ))}
          </ul>
        </div>
      )}
      <ol className="question-list">
        {results.questions.map((q) => (
          <QuestionResult key={q.number} q={q} people={results.attempts.length} who="students"
                          note={a.practice && q.counted !== false
                            ? "First tries: " + q.correct + " of " + q.answered + " right · right by the " + (a.redemption ? "second" : "third") + " try: " + (q.rightInTheEnd ?? q.correct)
                            : undefined} />
        ))}
      </ol>
      {confirmDialog}
    </div>
  );
}
