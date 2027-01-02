"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Send, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { QuizThemeHowTo } from "@/components/QuizThemeHowTo";
import { GradeChip } from "@/components/GradeChip";
import { HowToPlay } from "@/components/HowToPlay";
import { MODE_CHOICES } from "@/components/HostGame";
import { SkillGamesTry } from "@/components/skill/SkillGamesTry";
import { TurnAndFindTry } from "@/components/TurnAndFindTry";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { allowedGames, gameTitle, isPuzzle, type PuzzleGame } from "@/lib/arcade";
import type { AssignmentSummary } from "@/lib/assignments";
import type { ModeChoice } from "@/lib/confidencePreset";
import type { QuizSummary } from "@/lib/content";
import { arcadeHowTo, arcadeScenes, CLASS_ESCAPE_HELP, CLASS_ESCAPE_HOW, PAPER_SHEETS_HELP, PAPER_SHEETS_HOW, REVISION_HELP, REVISION_HOW, SKILL_GAMES_HELP, SKILL_GAMES_HOW, classEscapeScenes, CUBE_LINES_HELP, CUBE_LINES_HOW, cubeLinesScenes, demoScenes, CHOICE_HELP, FEATURE_HELP, HOW_TO_PLAY, MAP_TEAMS_HELP, MAP_TEAMS_HOW, mapTeamsScenes, PICTURE_REVEAL_HELP, PICTURE_REVEAL_HOW, pictureRevealScenes, RACE_FINISH_HELP, WORD_PRACTICE_HELP, WORD_PRACTICE_HOW, COURSE_HELP, COURSE_HOW, STORY_HELP, STORY_HOW, TURN_AND_FIND_HELP, TURN_AND_FIND_HOW, TOWER_TEAMS_HELP, TOWER_TEAMS_HOW, towerTeamsScenes, GLOBE_TREK_HELP, GLOBE_TREK_HOW, globeTrekScenes }
  from "@/lib/howToPlay";
import { PictureField } from "@/components/PictureField";
import type { MediaRef } from "@/lib/media";
import { NEW_SETUP, revealRequest, setupProblem } from "@/lib/pictureReveal";
import { cubeRequest, NEW_CUBE } from "@/lib/cubeLines";
import { NEW_TOWER, towerRequest } from "@/lib/towerTeams";
import { FEWEST_TREK_QUESTIONS, globeRequest, NEW_GLOBE } from "@/lib/globeSetup";
import { TrekPreview } from "@/components/live/GlobeTrekLazy";
import { mapRequest, NEW_MAP } from "@/lib/mapTeams";
import { escapeRequest, NEW_ESCAPE, quizToTest, SELF_TEST_QUESTIONS, selfTestLegs } from "@/lib/classEscape";
import { useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { serverMode } from "@/lib/presentationPreset";
import { SCREEN_ONLY_MODES } from "@/components/Stage";

export default function HowToPlayRoute() {
  return (
    <AppFrame>
      <WaysToPlay />
    </AppFrame>
  );
}

/** How often a build break opens in the own-pace games, as the Assign box offers it by default. */
const BREAK_EVERY = 3;

/**
 * "Every way to play": each live game mode and each own-pace arcade game in one sitting — its name, the teacher's
 * steps, what students do, the small picture demo, and a button that starts a self-test of that game with one of the
 * teacher's own quizzes. The notes are the same ones the Host box and the lobby show; nothing is written twice here.
 */
function WaysToPlay() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<QuizSummary[] | null>(null);
  const [quizId, setQuizId] = useState("");
  const [starting, setStarting] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<QuizSummary[]>("/api/v1/content/quizzes/mine")
      .then((list) => {
        // Only a published quiz can be hosted, so only those can carry a self-test.
        const playable = list.filter((q) => q.versionId && q.playableCount > 0);
        setQuizzes(playable);
        setQuizId(quizToTest(playable)?.quizId ?? "");
      })
      .catch((e: unknown) => {
        setQuizzes([]);
        setError(e instanceof ApiError ? e.message : "IS Quiz could not load your quizzes, so a game can't be started from here.");
      });
  }, []);

  // The message and the quiz to choose are at the top of a long page, and the button pressed is far below them.
  useEffect(() => {
    if (error) window.scrollTo({ top: 0 });
  }, [error]);

  /** Brings the hidden list back; a full load, because the home page asks who is signed in only once. */
  async function showFirstSteps() {
    setError(null);
    try {
      await api("/api/v1/home/first-steps", { method: "POST", body: { hidden: false } });
      window.location.assign("/home");
    } catch {
      setError("IS Quiz could not bring your first steps back. Check your connection and try again.");
    }
  }

  /** Start this way of playing with the chosen quiz and open it: the self-test, or the classroom screen for Unplugged. */
  async function tryIt(choice: ModeChoice) {
    if (!quizId) return;
    setStarting(choice);
    setError(null);
    const mode = serverMode(choice);
    try {
      const game = await api<{ pin: string }>("/api/v1/live/games", {
        method: "POST",
        body: {
          quizId, mode, confidence: choice === "CONFIDENCE",
          teamCount: mode === "TEAM" || mode === "TILE_BOARD" || mode === "HOW_SURE" || mode === "RELAY" || mode === "BUILD" ? 2 : null,
          worldMap: mode === "EXPLORE" ? 1 : null,
        },
      });
      // Nobody joins these games on a device, so they have no self-test: the classroom screen is the whole game.
      // The self-test page shows its test students in frames, which its own page policy allows: a full load applies it.
      if (SCREEN_ONLY_MODES.includes(mode)) router.push("/teacher/host/" + game.pin);
      else window.location.assign("/teacher/host/" + game.pin + "/test");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(null);
    }
  }

  const [testPicture, setTestPicture] = useState<MediaRef | null>(null);

  /** Start an Own-pace round with a picture reveal on the chosen quiz and open its self-test: the vote is skipped with one picture. */
  async function tryPicture() {
    if (!quizId) return;
    const setup = { ...NEW_SETUP, on: true, pictures: testPicture ? [testPicture] : [] };
    const bad = setupProblem(setup, say);
    if (bad) {
      setError(bad.message);
      return;
    }
    setStarting("PICTURE");
    setError(null);
    try {
      const game = await api<{ pin: string }>("/api/v1/live/games", {
        method: "POST", body: { quizId, mode: "OWN_PACE", confidence: false, teamCount: null, worldMap: null, ...revealRequest(setup, true) },
      });
      window.location.assign("/teacher/host/" + game.pin + "/test");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(null);
    }
  }

  /** A class escape for one test student: only as many legs as this quiz can finish, and the longest clock. */
  async function tryEscape(legs: number) {
    if (!quizId) return;
    setStarting("ESCAPE");
    setError(null);
    try {
      const game = await api<{ pin: string }>("/api/v1/live/games", {
        method: "POST", body: { quizId, mode: "OWN_PACE", confidence: false, teamCount: null, worldMap: null, endAfterMinutes: 10, ranked: false,
          ...escapeRequest({ ...NEW_ESCAPE, on: true, legs }, true) },
      });
      window.location.assign("/teacher/host/" + game.pin + "/test");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(null);
    }
  }

  /** Map teams with two teams: the self-test's two students are put one in each, so both sides of the board can be played. */
  async function tryMap() {
    if (!quizId) return;
    setStarting("MAP");
    setError(null);
    try {
      const game = await api<{ pin: string }>("/api/v1/live/games", {
        method: "POST", body: { quizId, mode: "OWN_PACE", confidence: false, worldMap: null, endAfterMinutes: 10, ranked: false, ...mapRequest({ ...NEW_MAP, on: true, size: "SMALLER" }, [], true) },
      });
      window.location.assign("/teacher/host/" + game.pin + "/test");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(null);
    }
  }

  /** Cube Lines with two teams and hints: the self-test's two students are put one in each, so both teams can be played. */
  async function tryCube() {
    if (!quizId) return;
    setStarting("CUBE");
    setError(null);
    try {
      const game = await api<{ pin: string }>("/api/v1/live/games", {
        method: "POST", body: { quizId, mode: "OWN_PACE", confidence: false, worldMap: null, endAfterMinutes: 10, ranked: false, ...cubeRequest({ ...NEW_CUBE, on: true, hints: true }, [], true) },
      });
      window.location.assign("/teacher/host/" + game.pin + "/test");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(null);
    }
  }

  /** Tower teams with two teams and hints: one of the self-test's two students in each, so both towers can be built. */
  async function tryTower() {
    if (!quizId) return;
    setStarting("TOWER");
    setError(null);
    try {
      const game = await api<{ pin: string }>("/api/v1/live/games", {
        method: "POST", body: { quizId, mode: "OWN_PACE", confidence: false, worldMap: null, endAfterMinutes: 10, ranked: false, ...towerRequest({ ...NEW_TOWER, on: true, hints: true }, [], true) },
      });
      window.location.assign("/teacher/host/" + game.pin + "/test");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(null);
    }
  }

  const [globeShown, setGlobeShown] = useState(false);

  /** A Globe Trek for one test student, on the first route: every right answer is a step, and the wind helps at the end. */
  async function tryGlobe() {
    if (!quizId) return;
    setStarting("GLOBE");
    setError(null);
    try {
      const game = await api<{ pin: string }>("/api/v1/live/games", {
        method: "POST", body: { quizId, mode: "OWN_PACE", confidence: false, teamCount: null, worldMap: null, endAfterMinutes: 10, ranked: false, ...globeRequest({ ...NEW_GLOBE, on: true }, true) },
      });
      window.location.assign("/teacher/host/" + game.pin + "/test");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(null);
    }
  }

  /** Cube Lines or Tower played alone: a practice link of the chosen quiz, opened as a student would. */
  async function tryAlone(game: PuzzleGame) {
    setStarting("ALONE_" + game);
    setError(null);
    try {
      const made = await api<AssignmentSummary>("/api/v1/assignments/practice-link", { method: "POST", body: { quizId, game } });
      window.location.assign("/a/" + encodeURIComponent(made.code));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(null);
    }
  }

  if (!quizzes) return <LoadingState label={say("Loading your quizzes")} />;
  const chosen = quizzes.find((q) => q.quizId === quizId);
  const games = allowedGames(me.school.arcadeGames);
  const escapeLegs = chosen ? selfTestLegs(chosen.playableCount) : null;

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title={say("Every way to play")}
                  description={say("Every live game and every own-pace game, with what you do, what students do, and a game you can play yourself before your class does.")} />
      {error && <ErrorState message={say.known(error)} />}
      {me.firstSteps === "HIDDEN" && (
        <p className="muted" style={{ margin: 0 }}>
          {say("New to IS Quiz?")} <button type="button" className="btn btn-light" onClick={showFirstSteps}>{say("Show my first steps")}</button>
        </p>
      )}

      <div className="card stack">
        <h2>{say("Try one with your own quiz")}</h2>
        {quizzes.length === 0 ? (
          <p style={{ margin: 0 }}>
            {say.parts("You have no published quiz with questions that play live yet, so there is nothing to test a game with. {library} or {own}, then come back.", {
              library: <Link href="/library">{say("Pick one from the library")}</Link>,
              own: <Link href="/teacher/quiz/new">{say("write your own")}</Link>,
            })}
          </p>
        ) : (
          <>
            <FloatingSelect id="ways-quiz" label={say("Quiz to test with")} value={quizId} onChange={(e) => setQuizId(e.target.value)}>
              {quizzes.map((q) => <option key={q.quizId} value={q.quizId}>{q.title}</option>)}
            </FloatingSelect>
            <p className="muted" style={{ margin: 0 }}>{say("\"Test it yourself\" starts a real game of {title} in that way of playing and opens it with your own test students. Nothing is saved against a real student.", { title: chosen?.title ?? "" })}</p>
          </>
        )}
      </div>

      <h2>{say("Live games")}</h2>
      {MODE_CHOICES.map((m) => (
        <section key={m.value} className="card stack con-stack-sm" aria-labelledby={"way-" + m.value}>
          <h3 id={"way-" + m.value} style={{ margin: 0 }}>{say.known(m.label)}</h3>
          <p className="mode-trains" style={{ margin: 0 }}>{say("Trains: {trains}", { trains: say.known(m.trains) })}</p>
          <p className="mode-meta" style={{ margin: 0 }}>
            <span><Clock size={14} aria-hidden="true" /> <span className="sr-only">{say("Ideal time:")}{" "}</span>{say.known(m.time)}</span>
            <span><Users size={14} aria-hidden="true" /> <span className="sr-only">{say("Players:")}{" "}</span>{say.known(m.players)}</span>
          </p>
          <p style={{ margin: 0 }}>{say.known(m.text)}</p>
          <GradeChip game={m.value} />
          <HowToPlay game={m.label} how={HOW_TO_PLAY[m.value]} scenes={demoScenes(m.value)} />
          {quizzes.length > 0 && (
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-secondary" disabled={starting !== null} onClick={() => tryIt(m.value)}>
                {starting === m.value ? say("Starting…")
                  : SCREEN_ONLY_MODES.includes(serverMode(m.value)) ? say("Host it yourself") : say("Test it yourself")}
                <span className="sr-only">{" "}{say("in a {label} game", { label: say.known(m.label) })}</span>
              </button>
              {SCREEN_ONLY_MODES.includes(serverMode(m.value)) && (
                <span className="muted">{say(m.value === "UNPLUGGED" ? "No student has a device in an Unplugged game, so there is nothing to test beside it: it opens the classroom screen."
                  : "No student has a device in this game, so there is nothing to test beside it: it opens the classroom screen.")}</span>
              )}
            </div>
          )}
        </section>
      ))}

      <h2>{say("Own-pace games")}</h2>
      <p className="muted" style={{ margin: 0 }}>{say("These play inside an assignment, at each student's own pace, so there is no live game to test. Assign a quiz with one and open the link yourself to see it.")}</p>
      {games.map((g) => (
        <section key={g} className="card stack con-stack-sm" aria-labelledby={"way-alone-" + g}>
          <h3 id={"way-alone-" + g} style={{ margin: 0 }}>{say.known(gameTitle(g))}</h3>
          <GradeChip game={g} />
          <HowToPlay game={gameTitle(g)} how={arcadeHowTo(g, BREAK_EVERY)} scenes={arcadeScenes(g, BREAK_EVERY)} />
          {chosen && (
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <Link className="btn btn-secondary" href={"/teacher/quiz/" + chosen.quizId + "#assign"}>
                <Send aria-hidden="true" />{say("Assign {title} with it", { title: chosen.title })}</Link>
              {isPuzzle(g) && (
                <button type="button" className="btn btn-secondary" disabled={starting !== null} onClick={() => tryAlone(g)}>
                  {starting === "ALONE_" + g ? say("Starting…") : say("Test it yourself")}
                  <span className="sr-only">{" "}{say("in a {label} game", { label: say.known(gameTitle(g)) })}</span>
                </button>
              )}
            </div>
          )}
        </section>
      ))}

      <h2>{say("Endings")}</h2>
      <section className="card stack con-stack-sm" aria-labelledby="ending-race">
        <h3 id="ending-race" style={{ margin: 0 }}>{say.known(RACE_FINISH_HELP.title)}</h3>
        <p style={{ margin: 0 }}>{say.known(RACE_FINISH_HELP.summary)}</p>
        <GradeChip game="RACE_FINISH" />
        <ul style={{ margin: 0 }}>{RACE_FINISH_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
      </section>

      <section className="card stack con-stack-sm" aria-labelledby="ending-picture">
        <h3 id="ending-picture" style={{ margin: 0 }}>{say.known(PICTURE_REVEAL_HELP.title)}</h3>
        <p style={{ margin: 0 }}>{say.known(PICTURE_REVEAL_HELP.summary)}</p>
        <GradeChip game="PICTURE" />
        <ul style={{ margin: 0 }}>{PICTURE_REVEAL_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
        <HowToPlay game={PICTURE_REVEAL_HELP.title} how={PICTURE_REVEAL_HOW} scenes={pictureRevealScenes()} />
        {chosen && (
          <>
            <p className="muted" style={{ margin: 0 }}>{say("To test it yourself, add a picture and describe it. You then play as the test students: answer, earn brushes and paint.")}</p>
            <PictureField label={say("the picture reveal")} value={testPicture} onChange={setTestPicture} />
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="btn btn-secondary" disabled={starting !== null} onClick={() => void tryPicture()}>
                {starting === "PICTURE" ? say("Starting…") : say("Test it yourself")}
                <span className="sr-only">{" "}{say("in a {label} game", { label: say.known(PICTURE_REVEAL_HELP.title) })}</span>
              </button>
            </div>
          </>
        )}
      </section>

      <section className="card stack con-stack-sm" aria-labelledby="ending-escape">
        <h3 id="ending-escape" style={{ margin: 0 }}>{say.known(CLASS_ESCAPE_HELP.title)}</h3>
        <p style={{ margin: 0 }}>{say.known(CLASS_ESCAPE_HELP.summary)}</p>
        <GradeChip game="ESCAPE" />
        <ul style={{ margin: 0 }}>{CLASS_ESCAPE_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
        <HowToPlay game={CLASS_ESCAPE_HELP.title} how={CLASS_ESCAPE_HOW} scenes={classEscapeScenes()} />
        {chosen && (escapeLegs === null ? (
          <p className="muted" style={{ margin: 0 }}>{say("Questions in this quiz: {n}. One test student can reach the last oasis only with {m} or more, so choose a longer quiz above to test this.",
            { n: chosen.playableCount, m: SELF_TEST_QUESTIONS })}</p>
        ) : (
          <>
            <p className="muted" style={{ margin: 0 }}>{say("The test has {n} legs and 10 minutes. One test student is enough: every 3 right answers move the caravan, and nearly all of them must be right to reach the last oasis.", { n: escapeLegs })}</p>
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="btn btn-secondary" disabled={starting !== null} onClick={() => void tryEscape(escapeLegs)}>
                {starting === "ESCAPE" ? say("Starting…") : say("Test it yourself")}
                <span className="sr-only">{" "}{say("in a {label} game", { label: say.known(CLASS_ESCAPE_HELP.title) })}</span>
              </button>
            </div>
          </>
        ))}
      </section>

      <section className="card stack con-stack-sm" aria-labelledby="ending-map">
        <h3 id="ending-map" style={{ margin: 0 }}>{say.known(MAP_TEAMS_HELP.title)}</h3>
        <p style={{ margin: 0 }}>{say.known(MAP_TEAMS_HELP.summary)}</p>
        <GradeChip game="MAP" />
        <ul style={{ margin: 0 }}>{MAP_TEAMS_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
        <HowToPlay game={MAP_TEAMS_HELP.title} how={MAP_TEAMS_HOW} scenes={mapTeamsScenes()} />
        {chosen && (
          <>
            <p className="muted" style={{ margin: 0 }}>{say("The test has 2 teams, 10 minutes and two test students, one in each team. Answer as either of them, then open the garden and plant. Press End now on the class screen to see the count.")}</p>
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              <button type="button" className="btn btn-secondary" disabled={starting !== null} onClick={() => void tryMap()}>
                {starting === "MAP" ? say("Starting…") : say("Test it yourself")}
                <span className="sr-only">{" "}{say("in a {label} game", { label: say.known(MAP_TEAMS_HELP.title) })}</span>
              </button>
            </div>
          </>
        )}
      </section>

      {me.cubeLines && (
        <section className="card stack con-stack-sm" aria-labelledby="ending-cube">
          <h3 id="ending-cube" style={{ margin: 0 }}>{say.known(CUBE_LINES_HELP.title)}</h3>
          <p style={{ margin: 0 }}>{say.known(CUBE_LINES_HELP.summary)}</p>
          <GradeChip game="CUBE" />
          <ul style={{ margin: 0 }}>{CUBE_LINES_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
          <HowToPlay game={CUBE_LINES_HELP.title} how={CUBE_LINES_HOW} scenes={cubeLinesScenes()} />
          {chosen && (
            <>
              <p className="muted" style={{ margin: 0 }}>{say("The test has 2 teams, 10 minutes and two test students, one in each team. Answer as either of them, then open the cube and drop a bead. Press End now on the class screen to see the count.")}</p>
              <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                <button type="button" className="btn btn-secondary" disabled={starting !== null} onClick={() => void tryCube()}>
                  {starting === "CUBE" ? say("Starting…") : say("Test it yourself")}
                  <span className="sr-only">{" "}{say("in a {label} game", { label: say.known(CUBE_LINES_HELP.title) })}</span>
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {me.towerTeams && (
        <section className="card stack con-stack-sm" aria-labelledby="ending-tower">
          <h3 id="ending-tower" style={{ margin: 0 }}>{say.known(TOWER_TEAMS_HELP.title)}</h3>
          <p style={{ margin: 0 }}>{say.known(TOWER_TEAMS_HELP.summary)}</p>
          <GradeChip game="TOWER" />
          <ul style={{ margin: 0 }}>{TOWER_TEAMS_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
          <HowToPlay game={TOWER_TEAMS_HELP.title} how={TOWER_TEAMS_HOW} scenes={towerTeamsScenes()} />
          {chosen && (
            <>
              <p className="muted" style={{ margin: 0 }}>{say("The test has 2 teams, 10 minutes and two test students, one in each team. Answer as either of them, then open the tower and place a block. Press End now on the class screen to see the towers go up.")}</p>
              <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                <button type="button" className="btn btn-secondary" disabled={starting !== null} onClick={() => void tryTower()}>
                  {starting === "TOWER" ? say("Starting…") : say("Test it yourself")}
                  <span className="sr-only">{" "}{say("in a {label} game", { label: say.known(TOWER_TEAMS_HELP.title) })}</span>
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {me.globeTrek && (
        <section className="card stack con-stack-sm" aria-labelledby="ending-globe">
          <h3 id="ending-globe" style={{ margin: 0 }}>{say.known(GLOBE_TREK_HELP.title)}</h3>
          <p style={{ margin: 0 }}>{say.known(GLOBE_TREK_HELP.summary)}</p>
          <GradeChip game="GLOBE" />
          <ul style={{ margin: 0 }}>{GLOBE_TREK_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
          <HowToPlay game={GLOBE_TREK_HELP.title} how={GLOBE_TREK_HOW} scenes={globeTrekScenes()} />
          {globeShown ? <TrekPreview /> : (
            <div><button type="button" className="btn btn-secondary" onClick={() => setGlobeShown(true)}>{say("See the globe and its routes")}</button></div>
          )}
          {chosen && (chosen.playableCount < FEWEST_TREK_QUESTIONS ? (
            <p className="muted" style={{ margin: 0 }}>{say("Questions in this quiz: {n}. A Globe Trek needs {m} or more, so choose a longer quiz above to test this.",
              { n: chosen.playableCount, m: FEWEST_TREK_QUESTIONS })}</p>
          ) : (
            <>
              <p className="muted" style={{ margin: 0 }}>{say("The test takes the route across the oceans, with 5 stops and 10 minutes. One test student is enough: every right answer is a step, and once the questions run out the wind carries you to the next stop.")}</p>
              <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                <button type="button" className="btn btn-secondary" disabled={starting !== null} onClick={() => void tryGlobe()}>
                  {starting === "GLOBE" ? say("Starting…") : say("Test it yourself")}
                  <span className="sr-only">{" "}{say("in a {label} game", { label: say.known(GLOBE_TREK_HELP.title) })}</span>
                </button>
              </div>
            </>
          ))}
        </section>
      )}

      {me.quizThemes && <QuizThemeHowTo quizId={quizId} />}
      {me.turnAndFind && (
        <>
          <h2>{say("3D questions")}</h2>
          <section className="card stack con-stack-sm" aria-labelledby="way-turn-and-find">
            <h3 id="way-turn-and-find" style={{ margin: 0 }}>{say.known(TURN_AND_FIND_HELP.title)}</h3>
            <p style={{ margin: 0 }}>{say.known(TURN_AND_FIND_HELP.summary)}</p>
            <ul style={{ margin: 0 }}>{TURN_AND_FIND_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
            <HowToPlay game={TURN_AND_FIND_HELP.title} how={TURN_AND_FIND_HOW} />
            <TurnAndFindTry />
            <div><Link className="btn btn-secondary" href="/teacher/quiz/new">{say("Make a quiz")}</Link></div>
          </section>
        </>
      )}

      {me.skillGames && (
        <>
          <h2>{say("Games that practise a skill")}</h2>
          <section className="card stack con-stack-sm" aria-labelledby="way-skill-games">
            <h3 id="way-skill-games" style={{ margin: 0 }}>{say.known(SKILL_GAMES_HELP.title)}</h3>
            <p style={{ margin: 0 }}>{say.known(SKILL_GAMES_HELP.summary)}</p>
            <ul style={{ margin: 0 }}>{SKILL_GAMES_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
            <HowToPlay game={SKILL_GAMES_HELP.title} how={SKILL_GAMES_HOW} />
            <SkillGamesTry />
            <div><Link className="btn btn-secondary" href="/teacher/quiz/new">{say("Make a quiz")}</Link></div>
          </section>
        </>
      )}

      {me.stories && (
        <>
          <h2>{say("Reading")}</h2>
          <section className="card stack con-stack-sm" aria-labelledby="way-stories">
            <h3 id="way-stories" style={{ margin: 0 }}>{say.known(STORY_HELP.title)}</h3>
            <p style={{ margin: 0 }}>{say.known(STORY_HELP.summary)}</p>
            <ul style={{ margin: 0 }}>{STORY_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
            <HowToPlay game={STORY_HELP.title} how={STORY_HOW} />
            <div><Link className="btn btn-secondary" href="/teacher/quiz/new?kind=story">{say("Write a story")}</Link></div>
          </section>
        </>
      )}

      {me.revision && (
        <section className="card stack con-stack-sm" aria-labelledby="way-revision">
          <h3 id="way-revision" style={{ margin: 0 }}>{say.known(REVISION_HELP.title)}</h3>
          <p style={{ margin: 0 }}>{say.known(REVISION_HELP.summary)}</p>
          <ul style={{ margin: 0 }}>{REVISION_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
          <HowToPlay game={REVISION_HELP.title} how={REVISION_HOW} />
          <div><Link className="btn btn-secondary" href="/home">{say("Open your home page")}</Link></div>
        </section>
      )}

      <section className="card stack con-stack-sm" aria-labelledby="way-paper-sheets">
        <h3 id="way-paper-sheets" style={{ margin: 0 }}>{say.known(PAPER_SHEETS_HELP.title)}</h3>
        <p style={{ margin: 0 }}>{say.known(PAPER_SHEETS_HELP.summary)}</p>
        <ul style={{ margin: 0 }}>{PAPER_SHEETS_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
        <HowToPlay game={PAPER_SHEETS_HELP.title} how={PAPER_SHEETS_HOW} />
        <p style={{ margin: 0 }}>{say("Open an assignment of a batch and press Paper answer sheets.")}</p>
      </section>

      {me.courseBuilder && (
        <section className="card stack con-stack-sm" aria-labelledby="way-courses">
          <h3 id="way-courses" style={{ margin: 0 }}>{say.known(COURSE_HELP.title)}</h3>
          <p style={{ margin: 0 }}>{say.known(COURSE_HELP.summary)}</p>
          <ul style={{ margin: 0 }}>{COURSE_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
          <HowToPlay game={COURSE_HELP.title} how={COURSE_HOW} />
          <div><Link className="btn btn-secondary" href="/teacher/courses/new">{say("Make a course")}</Link></div>
        </section>
      )}

      {me.wordLists && (
        <>
          <h2>{say("Language learning")}</h2>
          <section className="card stack con-stack-sm" aria-labelledby="way-words">
            <h3 id="way-words" style={{ margin: 0 }}>{say.known(WORD_PRACTICE_HELP.title)}</h3>
            <p style={{ margin: 0 }}>{say.known(WORD_PRACTICE_HELP.summary)}</p>
            <ul style={{ margin: 0 }}>{WORD_PRACTICE_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
            <HowToPlay game={WORD_PRACTICE_HELP.title} how={WORD_PRACTICE_HOW} />
            <div><Link className="btn btn-secondary" href="/teacher/words">{say("Open Word lists")}</Link></div>
          </section>
        </>
      )}

      <h2>{say("Rewards and profiles")}</h2>
      <p className="muted" style={{ margin: 0 }}>{say("These are not games to host. A school switches each one on in its settings, and each student needs a yes on file.")}</p>
      {[...FEATURE_HELP, CHOICE_HELP].map((f) => (
        <section key={f.category} className="card stack con-stack-sm" aria-labelledby={"feature-" + f.category}>
          <h3 id={"feature-" + f.category} style={{ margin: 0 }}>{say.known(f.title)}</h3>
          <p style={{ margin: 0 }}>{say.known(f.summary)}</p>
          <ul style={{ margin: 0 }}>{f.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
