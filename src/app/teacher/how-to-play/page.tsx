"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Send, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { HowToPlay } from "@/components/HowToPlay";
import { MODE_CHOICES } from "@/components/HostGame";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { allowedGames, GAME_WORDS } from "@/lib/arcade";
import type { ModeChoice } from "@/lib/confidencePreset";
import type { QuizSummary } from "@/lib/content";
import { arcadeHowTo, arcadeScenes, demoScenes, CHOICE_HELP, FEATURE_HELP, HOW_TO_PLAY } from "@/lib/howToPlay";
import { useMe } from "@/lib/me";
import { serverMode } from "@/lib/presentationPreset";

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
        if (playable.length > 0) setQuizId(playable[0].quizId);
      })
      .catch((e: unknown) => {
        setQuizzes([]);
        setError(e instanceof ApiError ? e.message : "IS Quiz could not load your quizzes, so a game can't be started from here.");
      });
  }, []);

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
          teamCount: mode === "TEAM" || mode === "RELAY" || mode === "BUILD" ? 2 : null,
          worldMap: mode === "EXPLORE" ? 1 : null,
        },
      });
      // Nobody joins an Unplugged game on a device, so it has no self-test: its own screen is the whole game.
      // The self-test page shows its test students in frames, which its own page policy allows: a full load applies it.
      if (mode === "UNPLUGGED") router.push("/teacher/host/" + game.pin);
      else window.location.assign("/teacher/host/" + game.pin + "/test");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(null);
    }
  }

  if (!quizzes) return <LoadingState rows={4} label="Loading your quizzes" />;
  const chosen = quizzes.find((q) => q.quizId === quizId);
  const games = allowedGames(me.school.arcadeGames);

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title="Every way to play"
                  description="Every live game and every own-pace game, with what you do, what students do, and a game you can play yourself before your class does." />
      {error && <ErrorState message={error} />}

      <div className="card stack">
        <h2>Try one with your own quiz</h2>
        {quizzes.length === 0 ? (
          <p style={{ margin: 0 }}>
            You have no published quiz with questions that play live yet, so there is nothing to test a game with.{" "}
            <Link href="/library">Pick one from the library</Link> or <Link href="/teacher/quiz/new">write your own</Link>, then come back.
          </p>
        ) : (
          <>
            <FloatingSelect id="ways-quiz" label="Quiz to test with" value={quizId} onChange={(e) => setQuizId(e.target.value)}>
              {quizzes.map((q) => <option key={q.quizId} value={q.quizId}>{q.title}</option>)}
            </FloatingSelect>
            <p className="muted" style={{ margin: 0 }}>
              &quot;Test it yourself&quot; starts a real game of {chosen?.title} in that way of playing and opens it with your own
              test students. Nothing is saved against a real student.
            </p>
          </>
        )}
      </div>

      <h2>Live games</h2>
      {MODE_CHOICES.map((m) => (
        <section key={m.value} className="card stack con-stack-sm" aria-labelledby={"way-" + m.value}>
          <h3 id={"way-" + m.value} style={{ margin: 0 }}>{m.label}</h3>
          <p className="mode-trains" style={{ margin: 0 }}>Trains: {m.trains}</p>
          <p className="mode-meta" style={{ margin: 0 }}>
            <span><Clock size={14} aria-hidden="true" /> <span className="sr-only">Ideal time: </span>{m.time}</span>
            <span><Users size={14} aria-hidden="true" /> <span className="sr-only">Players: </span>{m.players}</span>
          </p>
          <p style={{ margin: 0 }}>{m.text}</p>
          <HowToPlay game={m.label} how={HOW_TO_PLAY[m.value]} scenes={demoScenes(m.value)} />
          {quizzes.length > 0 && (
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-secondary" disabled={starting !== null} onClick={() => tryIt(m.value)}>
                {starting === m.value ? "Starting…"
                  : m.value === "UNPLUGGED" ? "Host it yourself" : "Test it yourself"}
                <span className="sr-only"> in a {m.label} game</span>
              </button>
              {m.value === "UNPLUGGED" && (
                <span className="muted">No student has a device in an Unplugged game, so there is nothing to test beside it: it opens the classroom screen.</span>
              )}
            </div>
          )}
        </section>
      ))}

      <h2>Own-pace games</h2>
      <p className="muted" style={{ margin: 0 }}>
        These play inside an assignment, at each student&apos;s own pace, so there is no live game to test. Assign a quiz
        with one and open the link yourself to see it.
      </p>
      {games.map((g) => (
        <section key={g} className="card stack con-stack-sm" aria-labelledby={"way-" + g}>
          <h3 id={"way-" + g} style={{ margin: 0 }}>{GAME_WORDS[g].title}</h3>
          <HowToPlay game={GAME_WORDS[g].title} how={arcadeHowTo(g, BREAK_EVERY)} scenes={arcadeScenes(g, BREAK_EVERY)} />
          {chosen && (
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
              <Link className="btn btn-secondary" href={"/teacher/quiz/" + chosen.quizId + "#assign"}>
                <Send aria-hidden="true" />Assign {chosen.title} with it
              </Link>
            </div>
          )}
        </section>
      ))}

      <h2>Rewards and profiles</h2>
      <p className="muted" style={{ margin: 0 }}>
        These are not games to host. A school switches each one on in its settings, and each student needs a yes on file.
      </p>
      {[...FEATURE_HELP, CHOICE_HELP].map((f) => (
        <section key={f.category} className="card stack con-stack-sm" aria-labelledby={"feature-" + f.category}>
          <h3 id={"feature-" + f.category} style={{ margin: 0 }}>{f.title}</h3>
          <p style={{ margin: 0 }}>{f.summary}</p>
          <ul style={{ margin: 0 }}>{f.points.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
