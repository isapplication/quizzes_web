"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { QuestionResult, type ReportQuestion } from "@/components/QuestionResult";
import { GAME_MODES, TeamBadge } from "@/components/Stage";
import { api, ApiError } from "@/lib/api";
import { ReportActions } from "@/components/ReportActions";
import { hardQuestions } from "@/lib/reports";
import { calibrationLine, misconceptions, type Calibration } from "@/lib/confidenceView";
import { fairPlayLine, heldGuestsLine, type FairPlay } from "@/lib/fairGame";
import { Hourglass } from "lucide-react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { filterQuery, gradeLabel, NO_FILTER, NOT_PROVIDED, type DetailFilter } from "@/lib/joinDetails";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";

interface Report {
  gameId: string;
  quizTitle: string;
  pin: string;
  status: string;
  classCode: string | null;
  requireSignIn: boolean;
  startedAt: string | null;
  endedAt: string | null;
  summary: { players: number; guests: number; averageScore: number; averageCorrectPercent: number; hardestQuestion: number | null };
  players: { rank: number; name: string; guest: boolean; score: number; correct: number; answered: number; questions: number;
    team: number | null; members?: string[] | null;
    /** What the player gave on joining, when the game asked (missing from an older API). */
    grade?: number | null; course?: string | null; key?: string | null;
    studentId?: string | null; studentName?: string | null }[];
  /** The grades, courses and keys players gave in this game: what the filters offer. Missing from an older API. */
  details?: { grades: number[]; courses: string[]; keys: string[] };
  /** True when the players shown are a filtered part of the game. */
  filtered?: boolean;
  /** CLASSIC, TEAM, ACCURACY, LECTURE or UNPLUGGED. */
  mode: string;
  /** False for a Lecture: no ranks (each rank is 0, players in name order). Missing from an older API: true. */
  ranked?: boolean;
  /** Team games: teams by their members' average score. */
  teams: { rank: number; team: number; score: number; players: number; name?: string }[];
  questions: ReportQuestion[];
  /** Fair game (wave 1, F11): players with answers sooner than anyone could read. Missing from an older API. */
  fairPlay?: FairPlay | null;
}

export default function GameReportPage() {
  return (
    <AppFrame>
      <GameReport />
    </AppFrame>
  );
}

/** One game's results: how the class did, every player (guests marked) and each question's answers. */
function GameReport() {
  const { gameId } = useParams<{ gameId: string }>();
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sure, setSure] = useState<Calibration | null>(null);
  // Grade, course and extra key the players gave on joining (when the teacher asked): the players table follows them.
  const [filter, setFilter] = useState<DetailFilter>(NO_FILTER);

  useEffect(() => {
    api<Report>("/api/v1/live/games/" + gameId + "/report" + filterQuery(filter))
      .then((r) => { setReport(r); setError(null); })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load this report."));
  }, [gameId, filter]);

  useEffect(() => {
    // Confidence bets (gap 43): shown only when somebody bet; a failure here never hides the report.
    api<Calibration>("/api/v1/live/games/" + gameId + "/confidence").then(setSure).catch(() => setSure(null));
  }, [gameId]);

  if (error && !report) return <ErrorState message={error} />;
  if (!report) return <LoadingState rows={6} label="Loading the report" />;
  const s = report.summary;
  const finished = report.status === "FINISHED";
  const ranked = report.ranked !== false;
  const unplugged = report.mode === "UNPLUGGED";
  const details = report.details ?? { grades: [], courses: [], keys: [] };
  const hasDetails = details.grades.length > 0 || details.courses.length > 0 || details.keys.length > 0;

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title={report.quizTitle}
                  description={<>{report.startedAt ? new Date(report.startedAt).toLocaleString() : "Not started"}
                    {" · "}{unplugged ? "Played together on the classroom screen"
                      : report.requireSignIn ? "Signed-in students" + (report.classCode ? " of " + report.classCode : "") : "Anyone with the PIN"}
                    {" · "}{GAME_MODES.find((m) => m.value === report.mode)?.label ?? "Classic"} game</>}
                  action={finished && report.players.length > 0
                    ? <ReportActions filePath={{ csv: "/api/v1/live/games/" + gameId + "/report.csv", xlsx: "/api/v1/live/games/" + gameId + "/report.xlsx" }}
                                     fileName={report.quizTitle} reteachPath={"/api/v1/live/games/" + gameId + "/reteach"}
                                     aiReteachPath={"/api/v1/live/games/" + gameId + "/reteach-ai"}
                                     hard={hardQuestions(report.questions).length} onError={setError} /> : undefined} />
      {error && <ErrorState message={error} />}
      {!finished && (
        <EmptyState title="This game hasn't finished yet" icon={Hourglass}>The report appears when the game reaches the podium.</EmptyState>
      )}
      {finished && (
        <>
          {!unplugged && (
            <div className="con-stats" role="group" aria-label="How the class did">
              <div className="con-stat">
                <span className="con-stat-label">Players</span><strong className="con-stat-value">{s.players}</strong>
                {s.guests > 0 && <span className="con-stat-note">{s.guests} with a nickname</span>}
              </div>
              <div className="con-stat"><span className="con-stat-label">Average correct</span><strong className="con-stat-value">{s.averageCorrectPercent}%</strong></div>
              {ranked && <div className="con-stat"><span className="con-stat-label">Average score</span><strong className="con-stat-value">{s.averageScore}</strong></div>}
              <div className="con-stat">
                <span className="con-stat-label">Hardest question</span>
                <strong className="con-stat-value">{s.hardestQuestion ? "Question " + s.hardestQuestion : "–"}</strong>
              </div>
              <div className="con-stat">
                <span className="con-stat-label">Fair play</span>
                <strong className="con-stat-value">{fairPlayLine(report.fairPlay)}</strong>
                {report.fairPlay && report.fairPlay.players.length > 0 && (
                  <span className="con-stat-note">
                    {report.fairPlay.players.slice(0, 5).map((p) =>
                      `${p.name} (${p.flags} too fast${p.suspected ? ", suspected bot" : ""})`).join(" · ")}
                    {report.fairPlay.players.length > 5 ? ` · and ${report.fairPlay.players.length - 5} more` : ""}
                  </span>
                )}
                {heldGuestsLine(report.fairPlay) && <span className="con-stat-note">{heldGuestsLine(report.fairPlay)}</span>}
              </div>
            </div>
          )}
          {calibrationLine(sure) && (
            <section className="stack con-stack-sm" aria-labelledby="report-sure">
              <h2 id="report-sure">How sure the class was</h2>
              <p>{calibrationLine(sure)}</p>
              {misconceptions(sure).length > 0 ? (
                <>
                  <p className="muted">Many players were sure and wrong on these. They are worth teaching again.</p>
                  <ul>
                    {misconceptions(sure).map((q) => (
                      <li key={q.number}><strong>Question {q.number}</strong>: {q.text} ({q.sureWrong} sure and wrong, {q.sureRight} sure and right)</li>
                    ))}
                  </ul>
                </>
              ) : <p className="muted">No question had many players who were sure and wrong.</p>}
            </section>
          )}
          {unplugged && report.players[0] && (
            <div className="con-stats" role="group" aria-label="How the class did">
              <div className="con-stat"><span className="con-stat-label">The class scored</span><strong className="con-stat-value">{report.players[0].score}</strong></div>
              <div className="con-stat">
                <span className="con-stat-label">Right answers</span>
                <strong className="con-stat-value">{report.players[0].correct} of {report.players[0].questions}</strong>
              </div>
            </div>
          )}

          {report.teams.length > 0 && (
            <section className="stack con-stack-sm" aria-labelledby="report-teams">
              <h2 id="report-teams">Teams</h2>
              <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-teams-caption">
                <table>
                  <caption id="report-teams-caption" className="sr-only">Teams by their average score</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="num">Rank</th><th scope="col">Team</th><th scope="col" className="num">Players</th>
                      <th scope="col" className="num">Average score</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.teams.map((t) => (
                      <tr key={t.team}>
                        <td className="num">{t.rank}</td>
                        <td><TeamBadge team={t.team} name={t.name} /></td>
                        <td className="num">{t.players}</td>
                        <td className="num">{t.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {!unplugged && (
            <section className="stack con-stack-sm" aria-labelledby="report-players">
              <h2 id="report-players">Players</h2>
              {hasDetails && (
                <div className="report-filters" role="group" aria-label="Filter the players">
                  {details.grades.length > 0 && (
                    <FloatingSelect id="f-grade" label="Grade" value={filter.grade}
                                    onChange={(e) => setFilter({ ...filter, grade: e.target.value })}>
                      <option value="">All grades</option>
                      {details.grades.map((g) => <option key={g} value={String(g)}>{gradeLabel(g)}</option>)}
                      <option value={NOT_PROVIDED}>Not provided</option>
                    </FloatingSelect>
                  )}
                  {details.courses.length > 0 && (
                    <FloatingSelect id="f-course" label="Course" value={filter.course}
                                    onChange={(e) => setFilter({ ...filter, course: e.target.value })}>
                      <option value="">All courses</option>
                      {details.courses.map((c) => <option key={c} value={c}>{c}</option>)}
                      <option value={NOT_PROVIDED}>Not provided</option>
                    </FloatingSelect>
                  )}
                  {details.keys.length > 0 && (
                    <FloatingSelect id="f-key" label="Extra detail" value={filter.key}
                                    onChange={(e) => setFilter({ ...filter, key: e.target.value })}>
                      <option value="">All</option>
                      {details.keys.map((k) => <option key={k} value={k}>{k}</option>)}
                      <option value={NOT_PROVIDED}>Not provided</option>
                    </FloatingSelect>
                  )}
                  {report.filtered && (
                    <button type="button" className="btn btn-light" onClick={() => setFilter(NO_FILTER)}>Clear filters</button>
                  )}
                </div>
              )}
              {report.filtered && (
                <p className="muted" role="status">
                  Showing {report.players.length} of the game&apos;s players. The question figures below cover everyone.
                </p>
              )}
              <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-players-caption">
                <table>
                  <caption id="report-players-caption" className="sr-only">{ranked ? "Players by rank" : "Players by name"}</caption>
                  <thead>
                    <tr>
                      {ranked && <th scope="col" className="num">Rank</th>}<th scope="col">Name</th>
                      {report.teams.length > 0 && <th scope="col">Team</th>}{ranked && <th scope="col" className="num">Score</th>}
                      <th scope="col" className="num">Correct</th><th scope="col" className="num">Answered</th>
                      {details.grades.length > 0 && <th scope="col">Grade</th>}
                      {details.courses.length > 0 && <th scope="col">Course</th>}
                      {details.keys.length > 0 && <th scope="col">Extra detail</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {report.players.map((p, i) => (
                      <tr key={i + p.name}>
                        {ranked && <td className="num">{p.rank}</td>}
                        <td>
                          {p.name} {p.guest && <span className="chip">Guest</span>}
                          {p.studentId && <span className="con-sub">Roll number {p.studentId}</span>}
                          {p.members && p.members.length > 0 && <span className="con-sub">{p.members.join(", ")}</span>}
                        </td>
                        {report.teams.length > 0 && <td>{p.team
                          ? <TeamBadge team={p.team} name={report.teams.find((t) => t.team === p.team)?.name} /> : "–"}</td>}
                        {ranked && <td className="num">{p.score}</td>}
                        <td className="num">{p.correct} of {p.questions}</td>
                        <td className="num">{p.answered}</td>
                        {details.grades.length > 0 && <td>{gradeLabel(p.grade)}</td>}
                        {details.courses.length > 0 && <td>{p.course ?? "–"}</td>}
                        {details.keys.length > 0 && <td>{p.key ?? "–"}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <h2>Questions</h2>
          <ol className="question-list">
            {report.questions.map((q) => <QuestionResult key={q.number} q={q} people={s.players} />)}
          </ol>
        </>
      )}
    </div>
  );
}
