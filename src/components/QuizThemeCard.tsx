"use client";

import "@/theme/quiz-theme.css";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { ThemeDraft } from "@/components/QuizThemeForm";
import { ErrorState } from "@/components/ui/States";
import { ApiError } from "@/lib/api";
import type { QuizColours } from "@/lib/gameSkin";
import { useMe } from "@/lib/me";
import {
  coloursOf, type QuizTheme, readTheme, removeTheme, saveTheme, startingColours, type ThemedQuiz, themedQuizzes,
} from "@/lib/quizTheme";
import { type Phrase, useSay } from "@/lib/say";

/** Fetched when it is opened: it brings the live game's fonts and styles, which the editor does not need. */
const ThemeForm = dynamic(() => import("@/components/QuizThemeForm").then((m) => m.ThemeForm), {
  ssr: false, loading: () => <div className="quiz-theme-shape" />,
});

/**
 * "Theme", in the quiz editor: two colours and a picture for this quiz's live games, with the class screen and a phone drawn in
 * them. It is saved with its own button and needs no publishing. While the school keeps one look for every game, it says so.
 */
export function QuizThemeCard({ quizId, title, grade, story }: { quizId: string; title: string; grade: number; story: boolean }) {
  const say = useSay();
  const me = useMe();
  const id = useId();
  const [theme, setTheme] = useState<QuizTheme | null>(null);
  const [draft, setDraft] = useState<ThemeDraft | null>(null);
  const [reusable, setReusable] = useState<ThemedQuiz[] | null>(null);
  const [busy, setBusy] = useState<"save" | "remove" | "reuse" | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Phrase | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(() => {
    setLoadError(null);
    readTheme(quizId).then(setTheme)
      .catch((e) => setLoadError(e instanceof ApiError ? e.message : "IS Quiz could not load this quiz's theme. Please try again."));
  }, [quizId]);
  useEffect(load, [load]);

  const saved = theme && coloursOf(theme);

  function open(from: ThemeDraft) {
    setDraft(from);
    setReusable(null);
    setError(null);
    setNotice(null);
    heading.current?.focus();
  }

  function close(said: Phrase | null) {
    setDraft(null);
    setReusable(null);
    setError(null);
    setNotice(said);
    heading.current?.focus();
  }

  async function run(doing: "save" | "remove" | "reuse", work: () => Promise<void>) {
    setBusy(doing);
    setError(null);
    setNotice(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save the theme. Your choices are still here. Please try again.");
      // The picture was refused, not the colours: they stay, with the picture this quiz already had.
      if (doing === "save" && e instanceof ApiError && e.code.includes("picture")) {
        setDraft((chosen) => chosen && { ...chosen, background: theme?.background ?? null });
      }
    }
    setBusy(null);
  }

  const save = (chosen: ThemeDraft) => run("save", async () => {
    const now = await saveTheme(quizId, { wall: chosen.wall, glow: chosen.glow }, chosen.background?.mediaId ?? null);
    setTheme(now);
    close(now.darkened
      ? "Theme saved. A colour was too light for white words, so a darker one was saved."
      : "Theme saved. Choose it under Skin when you host this quiz.");
  });

  const remove = () => run("remove", async () => {
    await removeTheme(quizId);
    setTheme((was) => was && { ...was, wall: null, glow: null, background: null });
    close("Theme removed. This quiz uses your school's look.");
  });

  const showReusable = () => run("reuse", async () => {
    setReusable((await themedQuizzes()).filter((other) => other.quizId !== quizId));
    heading.current?.focus();
  });

  return (
    <section className="card stack con-stack-sm" aria-labelledby={id + "-title"} aria-busy={!theme && !loadError}>
      <h2 id={id + "-title"} ref={heading} tabIndex={-1} style={{ margin: 0 }}>{say("Theme")}</h2>
      {loadError ? <ErrorState message={loadError} onRetry={load} />
        : !theme ? <div className="quiz-theme-shape"><span className="sr-only">{say("Loading this quiz's theme")}</span></div>
        : !theme.allowed ? (
          <p style={{ margin: 0 }}>{say("Your school keeps one look for every game.")}{saved && <>{" "}{say("This quiz's saved theme is kept.")}</>}</p>
        ) : draft ? (
          <ThemeForm draft={draft} title={title} grade={grade} busy={busy === "save"}
                     onChange={(change) => setDraft((latest) => latest && { ...latest, ...change })} onSave={save} onCancel={() => close(null)} />
        ) : (
          <div className="quiz-theme-row">
            <div>
              {saved ? <><Swatches colours={saved} />{say("This quiz has its own theme.")}</> : say("This quiz uses your school's look")}
              {story && <p className="hint" style={{ margin: 0 }}>{say("A theme is for live games. Students who read the story on their own don't see it.")}</p>}
              {theme.background?.removed && <p className="hint" style={{ margin: 0 }}>{say("Its picture was removed from your school's pictures. The colours stay.")}</p>}
            </div>
            <div className="quiz-theme-actions">
              <button type="button" className="btn btn-light" disabled={busy !== null}
                      onClick={() => open({ ...(saved ?? startingColours(me.school.theme)), background: theme.background })}>
                {saved ? say("Change the theme") : say("Add a theme")}
              </button>
              {!saved && (
                <button type="button" className="btn btn-light" aria-expanded={reusable !== null} disabled={busy !== null}
                        onClick={() => (reusable ? setReusable(null) : void showReusable())}>
                  {say("Use the theme of another quiz")}
                </button>
              )}
              {saved && (
                <button type="button" className="btn btn-light" disabled={busy !== null} onClick={() => void remove()}>
                  {busy === "remove" ? say("Removing…") : say("Remove the theme")}
                </button>
              )}
            </div>
          </div>
        )}
      {reusable && !draft && (reusable.length === 0
        ? <p className="hint" style={{ margin: 0 }}>{say("None of your other quizzes has a theme yet. Add one here, and you can use it again.")}</p>
        : (
          <ul className="quiz-theme-reuse" aria-label={say("Your quizzes with a theme")}>
            {reusable.map((other) => {
              const colours = coloursOf(other.theme);
              return colours && (
                <li key={other.quizId}>
                  <button type="button" className="btn btn-light" dir="auto"
                          onClick={() => open({ ...colours, background: other.theme.background?.removed ? null : other.theme.background })}>
                    <Swatches colours={colours} />{other.title}
                  </button>
                </li>
              );
            })}
          </ul>
        ))}
      {error && <p className="alert alert-danger" role="alert" style={{ margin: 0 }}>{say.known(error)}</p>}
      <p className={notice ? "alert alert-success" : "sr-only"} role="status" style={{ margin: 0 }}>{notice ? say(notice) : ""}</p>
    </section>
  );
}

function Swatches({ colours }: { colours: QuizColours }) {
  return (
    <span className="quiz-theme-swatches" aria-hidden="true">
      <i style={{ background: colours.wall }} /><i style={{ background: colours.glow }} />
    </span>
  );
}
