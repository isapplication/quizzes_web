"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { HowToPlay } from "@/components/HowToPlay";
import { api, ApiError } from "@/lib/api";
import { QUIZ_THEME_HELP, QUIZ_THEME_HOW } from "@/lib/howToPlay";
import { type ThemedQuiz, themedQuizzes } from "@/lib/quizTheme";
import { useSay } from "@/lib/say";

/**
 * A quiz's own theme, on "Every way to play": how to give a quiz one, and a self-test of a game shown in it. {@code quizId} is the
 * quiz chosen at the top of that page; the test uses it when it has a theme, else the teacher's latest quiz that has one.
 */
export function QuizThemeHowTo({ quizId }: { quizId: string }) {
  const say = useSay();
  const [themed, setThemed] = useState<ThemedQuiz[]>([]);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Without the list there is no test to start; the notes are the page.
  useEffect(() => { themedQuizzes().then((list) => setThemed(list.filter((q) => q.theme.allowed))).catch(() => { }); }, []);

  const tested = themed.find((q) => q.quizId === quizId) ?? themed[0];

  async function tryIt() {
    if (!tested) return;
    setStarting(true);
    setError(null);
    try {
      const game = await api<{ pin: string }>("/api/v1/live/games", { method: "POST", body: { quizId: tested.quizId, mode: "CLASSIC", skin: "QUIZ" } });
      // A full load, so the page policy that lets the test students show in frames applies.
      window.location.assign("/teacher/host/" + game.pin + "/test");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setStarting(false);
    }
  }

  return (
    <section className="card stack con-stack-sm" aria-labelledby="way-quiz-theme">
      <h3 id="way-quiz-theme" style={{ margin: 0 }}>{say.known(QUIZ_THEME_HELP.title)}</h3>
      <p style={{ margin: 0 }}>{say.known(QUIZ_THEME_HELP.summary)}</p>
      <ul style={{ margin: 0 }}>{QUIZ_THEME_HELP.points.map((p) => <li key={p}>{say.known(p)}</li>)}</ul>
      <HowToPlay game={QUIZ_THEME_HELP.title} how={QUIZ_THEME_HOW} />
      {tested ? (
        <>
          <p className="muted" style={{ margin: 0 }}>{say("The test opens “{title}” in its own theme, with test students on the same page.", { title: tested.title })}</p>
          <div>
            <button type="button" className="btn btn-secondary" disabled={starting} onClick={() => void tryIt()}>
              {starting ? say("Starting…") : say("Test it yourself")}
              <span className="sr-only">{" "}{say.known(QUIZ_THEME_HELP.title)}</span>
            </button>
          </div>
        </>
      ) : quizId && <div><Link className="btn btn-secondary" href={"/teacher/quiz/" + quizId + "/edit"}>{say("Add a theme to your quiz")}</Link></div>}
      {error && <p className="alert alert-danger" role="alert" style={{ margin: 0 }}>{say.known(error)}</p>}
    </section>
  );
}
