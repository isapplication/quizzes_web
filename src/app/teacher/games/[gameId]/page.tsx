"use client";

import { groupName } from "@/lib/classGroups";
import { pageTag } from "@/lib/pageTag";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { QuestionResult, type ReportQuestion } from "@/components/QuestionResult";
import { GAME_MODES, type GameModeValue, SCREEN_ONLY_MODES, TeamBadge } from "@/components/Stage";
import { api, ApiError } from "@/lib/api";
import { ReportActions } from "@/components/ReportActions";
import { hardQuestions } from "@/lib/reports";
import { calibrationLine, misconceptions, type Calibration } from "@/lib/confidenceView";
import { fairPlayLine, heldGuestsLine, type FairPlay } from "@/lib/fairGame";
import { Hourglass } from "lucide-react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { filterQuery, gradeLabel, NO_FILTER, NOT_PROVIDED, type DetailFilter } from "@/lib/joinDetails";
import { useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { reportRaceLine } from "@/lib/raceFinish";
import { HowSureReport } from "@/components/live/HowSure";
import { parseClimbReport } from "@/lib/howSure";
import { OwnPaceReport } from "@/components/live/OwnPace";
import { parseOwnReport } from "@/lib/ownPace";
import { PictureReport } from "@/components/live/PictureReveal";
import { EscapeReportView } from "@/components/live/ClassEscape";
import { CubeReportView } from "@/components/live/CubeLines";
import { TowerReportView } from "@/components/live/TowerTeams";
import { MapReportView } from "@/components/live/MapTeams";
import { TrekReport } from "@/components/live/GlobeTrekLazy";
import { parseEscapeReport } from "@/lib/classEscape";
import { parseCubeReport } from "@/lib/cubeLines";
import { parseTowerReport } from "@/lib/towerTeams";
import { parseMapReport } from "@/lib/mapTeams";
import { parseRevealReport } from "@/lib/pictureReveal";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { SkillReport } from "@/components/skill/SkillReport";
import type { SkillResults } from "@/lib/skillGames/report";

interface Report {
  gameId: string;
  quizTitle: string;
  pin: string;
  status: string;
  classCode: string | null;
  className?: string | null;
  requireSignIn: boolean;
  startedAt: string | null;
  endedAt: string | null;
  summary: { players: number; guests: number; averageScore: number; averageCorrectPercent: number; hardestQuestion: number | null };
  players: { rank: number; name: string; guest: boolean; score: number; correct: number; answered: number; questions: number;
    team: number | null; members?: string[] | null;
    /** What the player gave on joining, when the game asked (missing from an older API). */
    grade?: number | null; course?: string | null; key?: string | null;
    studentId?: string | null; studentName?: string | null; skill?: SkillResults | null }[];
  /** The grades, courses and keys players gave in this game: what the filters offer. Missing from an older API. */
  details?: { grades: number[]; courses: string[]; keys: string[] };
  /** True when the players shown are a filtered part of the game. */
  filtered?: boolean;
  /** The server's GameMode name: CLASSIC, TEAM, UNPLUGGED… */
  mode: string;
  /** False for a Lecture: no ranks (each rank is 0, players in name order). Missing from an older API: true. */
  ranked?: boolean;
  /** A How sure are we? game: the final climb, each team's calibration and what to teach again. */
  build?: unknown;
  /** An Own-pace round: its length, each student's reach and each question's returns. */
  round?: unknown;
  /** Team games: teams by their members' average score. */
  teams: { rank: number; team: number; score: number; players: number; name?: string }[];
  questions: ReportQuestion[];
  /** Fair game (wave 1, F11): players with answers sooner than anyone could read. Missing from an older API. */
  fairPlay?: FairPlay | null;
  /** Race finish: present only when the game ended with a race. One line in the report, no rank, badge or mark. */
  race?: { ranked?: boolean; winner?: string } | null;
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
  const say = useSay();
  const { gameId } = useParams<{ gameId: string }>();
  const { firstSteps } = useMe();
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

  const canRead = report?.status === "FINISHED";
  useEffect(() => {
    // The last of a new teacher's first steps. A failure here never hides the report.
    if (canRead && firstSteps === "SHOWN") api("/api/v1/home/first-steps/report-opened", { method: "POST" }).catch(() => {});
  }, [canRead, firstSteps]);

  if (error && !report) return <ErrorState message={say.known(error)} />;
  if (!report) return <LoadingState label={say("Loading the report")} />;
  const s = report.summary;
  const finished = report.status === "FINISHED";
  const ranked = report.ranked !== false;
  // Played on the classroom screen: there are no players to list.
  const screenOnly = SCREEN_ONLY_MODES.includes(report.mode as GameModeValue);
  const climbing = report.mode === "HOW_SURE";
  const climbReport = climbing ? parseClimbReport(report.build) : null;
  const ownReport = report.mode === "OWN_PACE" ? parseOwnReport(report.round) : null;
  const pictureReport = report.mode === "OWN_PACE" ? parseRevealReport(report.round) : null;
  const mapReport = report.mode === "OWN_PACE" ? parseMapReport(report.round) : null;
  const cubeReport = report.mode === "OWN_PACE" ? parseCubeReport(report.round) : null;
  const towerReport = report.mode === "OWN_PACE" ? parseTowerReport(report.round) : null;
  const escapeReport = report.mode === "OWN_PACE" ? parseEscapeReport(report.round) : null;
  const trekReport = report.mode === "OWN_PACE" ? parseEscapeReport(report.round, "globe") : null;
  const details = report.details ?? { grades: [], courses: [], keys: [] };
  const hasDetails = details.grades.length > 0 || details.courses.length > 0 || details.keys.length > 0;

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title={report.quizTitle}
                  description={<>{report.startedAt ? new Date(report.startedAt).toLocaleString(pageTag()) : say("Not started")}
                    {" · "}{screenOnly ? say("Played together on the classroom screen")
                      : report.requireSignIn ? (report.classCode ? say("Signed-in students of {batch}", { batch: groupName(report) }) : say("Signed-in students")) : say("Anyone with the PIN")}
                    {" · "}{say("{mode} game", { mode: say.known(GAME_MODES.find((m) => m.value === report.mode)?.label) ?? say("Classic") })}</>}
                  action={finished && (report.players.length > 0 || report.mode === "TILE_BOARD")
                    ? <ReportActions filePath={{ csv: "/api/v1/live/games/" + gameId + "/report.csv", xlsx: "/api/v1/live/games/" + gameId + "/report.xlsx" }}
                                     fileName={report.quizTitle} reteachPath={"/api/v1/live/games/" + gameId + "/reteach"}
                                     aiReteachPath={"/api/v1/live/games/" + gameId + "/reteach-ai"}
                                     hard={hardQuestions(report.questions).length} onError={setError} /> : undefined} />
      {error && <ErrorState message={say.known(error)} />}
      {!finished && (
        <EmptyState title={say("This game hasn't finished yet")} icon={Hourglass}>{say("The report appears when the game reaches the podium.")}</EmptyState>
      )}
      {finished && (
        <>
          {report.race && <p className="muted" style={{ margin: 0 }}>{reportRaceLine(report.race, say)}</p>}
          {!screenOnly && (
            <div className="con-stats" role="group" aria-label={say("How the class did")}>
              <div className="con-stat">
                <span className="con-stat-label">{say("Players")}</span><strong className="con-stat-value">{s.players}</strong>
                {s.guests > 0 && <span className="con-stat-note">{say("{guests} with a nickname", { guests: s.guests })}</span>}
              </div>
              <div className="con-stat"><span className="con-stat-label">{say("Average correct")}</span><strong className="con-stat-value">{s.averageCorrectPercent}%</strong></div>
              {ranked && <div className="con-stat"><span className="con-stat-label">{say("Average score")}</span><strong className="con-stat-value">{s.averageScore}</strong></div>}
              <div className="con-stat">
                <span className="con-stat-label">{say("Hardest question")}</span>
                <strong className="con-stat-value">{s.hardestQuestion ? say("Question {hardestQuestion}", { hardestQuestion: s.hardestQuestion }) : "–"}</strong>
              </div>
              <div className="con-stat">
                <span className="con-stat-label">{say("Fair play")}</span>
                <strong className="con-stat-value">{say.known(fairPlayLine(report.fairPlay))}</strong>
                {report.fairPlay && report.fairPlay.players.length > 0 && (
                  <span className="con-stat-note">
                    {report.fairPlay.players.slice(0, 5).map((p) =>
                      say(p.suspected ? "{name} ({n} too fast, suspected bot)" : "{name} ({n} too fast)", { name: p.name, n: p.flags })).join(" · ")}
                    {report.fairPlay.players.length > 5 ? " " + say("· and {n} more", { n: report.fairPlay.players.length - 5 }) : ""}
                  </span>
                )}
                {heldGuestsLine(report.fairPlay) && <span className="con-stat-note">{say.known(heldGuestsLine(report.fairPlay))}</span>}
              </div>
            </div>
          )}
          {calibrationLine(sure) && (
            <section className="stack con-stack-sm" aria-labelledby="report-sure">
              <h2 id="report-sure">{say("How sure the class was")}</h2>
              <p>{say.known(calibrationLine(sure))}</p>
              {misconceptions(sure).length > 0 ? (
                <>
                  <p className="muted">{say("Many players were sure and wrong on these. They are worth teaching again.")}</p>
                  <ul>
                    {misconceptions(sure).map((q) => (
                      <li key={q.number}><strong>{say("Question {number}", { number: q.number })}</strong>: {q.text} ({say("{sureWrong} sure and wrong, {sureRight} sure and right", { sureWrong: q.sureWrong, sureRight: q.sureRight })})</li>
                    ))}
                  </ul>
                </>
              ) : <p className="muted">{say("No question had many players who were sure and wrong.")}</p>}
            </section>
          )}
          {pictureReport && <PictureReport report={pictureReport} />}
          {mapReport && <MapReportView report={mapReport} />}
          {cubeReport && <CubeReportView report={cubeReport} />}
          {towerReport && <TowerReportView report={towerReport} />}
          {escapeReport && <EscapeReportView report={escapeReport} questions={report.questions.map((q) => ({ number: q.number, text: q.text }))} />}
          {trekReport && <TrekReport report={trekReport} questions={report.questions.map((q) => ({ number: q.number, text: q.text }))} />}
          {ownReport && <OwnPaceReport report={ownReport} questions={report.questions.map((q) => ({ number: q.number, text: q.text }))} />}
          {climbReport && <HowSureReport report={climbReport} questions={report.questions.map((q) => ({ number: q.number, text: q.text }))} />}
          {report.mode === "UNPLUGGED" && report.players[0] && (
            <div className="con-stats" role="group" aria-label={say("How the class did")}>
              <div className="con-stat"><span className="con-stat-label">{say("The class scored")}</span><strong className="con-stat-value">{report.players[0].score}</strong></div>
              <div className="con-stat">
                <span className="con-stat-label">{say("Right answers")}</span>
                <strong className="con-stat-value">{say("{correct} of {questions}", { correct: report.players[0].correct, questions: report.players[0].questions })}</strong>
              </div>
            </div>
          )}

          {/* Map teams, Cube Lines and Tower teams have their own tables: their teams are compared by cells, lines or height, never by a score. */}
          {report.teams.length > 0 && !mapReport && !cubeReport && !towerReport && (
            <section className="stack con-stack-sm" aria-labelledby="report-teams">
              <h2 id="report-teams">{say("Teams")}</h2>
              <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-teams-caption">
                <table>
                  <caption id="report-teams-caption" className="sr-only">{climbing ? say("Teams by their step on the mountain") : screenOnly ? say("Teams by their score") : say("Teams by their average score")}</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="num">{say("Rank")}</th><th scope="col">{say("Team")}</th>{!screenOnly && <th scope="col" className="num">{say("Players")}</th>}
                      <th scope="col" className="num">{climbing ? say("Step") : screenOnly ? say("Score") : say("Average score")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.teams.map((t) => (
                      <tr key={t.team}>
                        <td className="num">{t.rank}</td>
                        <td><TeamBadge team={t.team} name={t.name} /></td>
                        {!screenOnly && <td className="num">{t.players}</td>}
                        <td className="num">{t.score}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {!screenOnly && (
            <section className="stack con-stack-sm" aria-labelledby="report-players">
              <h2 id="report-players">{say("Players")}</h2>
              {hasDetails && (
                <div className="report-filters" role="group" aria-label={say("Filter the players")}>
                  {details.grades.length > 0 && (
                    <FloatingSelect id="f-grade" label={say("Grade")} value={filter.grade}
                                    onChange={(e) => setFilter({ ...filter, grade: e.target.value })}>
                      <option value="">{say("All grades")}</option>
                      {details.grades.map((g) => <option key={g} value={String(g)}>{say.known(gradeLabel(g))}</option>)}
                      <option value={NOT_PROVIDED}>{say("Not provided")}</option>
                    </FloatingSelect>
                  )}
                  {details.courses.length > 0 && (
                    <FloatingSelect id="f-course" label={say("Course")} value={filter.course}
                                    onChange={(e) => setFilter({ ...filter, course: e.target.value })}>
                      <option value="">{say("All courses")}</option>
                      {details.courses.map((c) => <option key={c} value={c}>{c}</option>)}
                      <option value={NOT_PROVIDED}>{say("Not provided")}</option>
                    </FloatingSelect>
                  )}
                  {details.keys.length > 0 && (
                    <FloatingSelect id="f-key" label={say("Extra detail")} value={filter.key}
                                    onChange={(e) => setFilter({ ...filter, key: e.target.value })}>
                      <option value="">{say("All")}</option>
                      {details.keys.map((k) => <option key={k} value={k}>{k}</option>)}
                      <option value={NOT_PROVIDED}>{say("Not provided")}</option>
                    </FloatingSelect>
                  )}
                  {report.filtered && (
                    <button type="button" className="btn btn-light" onClick={() => setFilter(NO_FILTER)}>{say("Clear filters")}</button>
                  )}
                </div>
              )}
              {report.filtered && (
                <p className="muted" role="status">{say("Showing {n} of the game's players. The question figures below cover everyone.", { n: report.players.length })}</p>
              )}
              <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="report-players-caption">
                <table>
                  <caption id="report-players-caption" className="sr-only">{ranked ? say("Players by rank") : say("Players by name")}</caption>
                  <thead>
                    <tr>
                      {ranked && <th scope="col" className="num">{say("Rank")}</th>}<th scope="col">{say("Name")}</th>
                      {report.teams.length > 0 && <th scope="col">{say("Team")}</th>}{ranked && <th scope="col" className="num">{say("Score")}</th>}
                      <th scope="col" className="num">{say("Correct")}</th><th scope="col" className="num">{say("Answered")}</th>
                      {details.grades.length > 0 && <th scope="col">{say("Grade")}</th>}
                      {details.courses.length > 0 && <th scope="col">{say("Course")}</th>}
                      {details.keys.length > 0 && <th scope="col">{say("Extra detail")}</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {report.players.map((p, i) => (
                      <tr key={i + p.name}>
                        {ranked && <td className="num">{p.rank}</td>}
                        <td>
                          {p.name} {p.guest && <span className="chip">{say("Guest")}</span>}
                          {p.studentId && <span className="con-sub">{say("Roll number {studentId}", { studentId: p.studentId })}</span>}
                          {p.members && p.members.length > 0 && <span className="con-sub">{p.members.join(", ")}</span>}
                        </td>
                        {report.teams.length > 0 && <td>{p.team
                          ? <TeamBadge team={p.team} name={report.teams.find((t) => t.team === p.team)?.name} /> : "–"}</td>}
                        {ranked && <td className="num">{p.score}</td>}
                        <td className="num">{say("{correct} of {questions}", { correct: p.correct, questions: p.questions })}</td>
                        <td className="num">{p.answered}</td>
                        {details.grades.length > 0 && <td>{say.known(gradeLabel(p.grade))}</td>}
                        {details.courses.length > 0 && <td>{p.course ?? "–"}</td>}
                        {details.keys.length > 0 && <td>{p.key ?? "–"}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <SkillReport students={report.players} questions={report.questions} />
          <h2>{say("Questions")}</h2>
          <ol className="question-list">
            {report.questions.map((q) => <QuestionResult key={q.number} q={q} people={s.players} byTeam={report.mode === "TILE_BOARD"} />)}
          </ol>
        </>
      )}
    </div>
  );
}
