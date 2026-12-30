"use client";

import "@/theme/story.css";
import { ArrowUp, Check, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { QuestionSound } from "@/components/AudioField";
import { SolidPicture } from "@/components/live/Solid";
import { PassageView, SlideMedia } from "@/components/live/SlideExtras";
import { MathText } from "@/components/MathText";
import { Picture } from "@/components/Picture";
import { api, ApiError } from "@/lib/api";
import type { PlayQuestion, PlayState } from "@/lib/assignments";
import { pageSpeech, type StoryPage, withPages } from "@/lib/story";
import { ReadAloudButton, useSpeech } from "@/lib/readAloud";
import { useSay } from "@/lib/say";

/**
 * The pages this attempt has passed. Those turned here are kept as they are turned; the rest (a reload, another device,
 * or a story read before) are fetched once.
 */
export function useStoryPages(code: string, attemptKey: string | null, state: PlayState | null) {
  const [pages, setPages] = useState<StoryPage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const passed = state?.story ? state.answered : 0;
  const missing = pages.length < passed;

  const load = useCallback(() => {
    setError(null);
    api<StoryPage[]>("/api/v1/assignments/play/" + code + "/pages", { method: "POST", body: { attemptKey } })
      .then((read) => setPages((cur) => withPages(cur, read)))
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the pages you have read. Please try again."));
  }, [code, attemptKey]);

  useEffect(() => {
    if (missing && attemptKey) load();
  }, [missing, attemptKey, load]);

  const turned = useCallback((page: StoryPage) => setPages((cur) => withPages(cur, [page])), []);
  return { pages, loading: missing && !error, error, retry: load, turned };
}

/** "Read to me": in words for the youngest, the usual speaker button for everyone else. Hidden where nothing can speak. */
function ReadToMe({ page, young }: { page: PlayQuestion; young: boolean }) {
  const say = useSay();
  const text = pageSpeech(page);
  const { ready, speaking, say: speak, stop } = useSpeech();
  useEffect(() => stop, [text, stop]);
  if (!young) return <ReadAloudButton text={text} what="this page" />;
  if (!ready) return null;
  return (
    <button type="button" className="btn btn-light story-read-to-me" aria-pressed={speaking} onClick={() => (speaking ? stop() : speak(text))}>
      {speaking ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}{speaking ? say("Stop reading") : say("Read to me")}
    </button>
  );
}

/** One page: its title, words, picture or video, sound and longer text. */
export function StoryPageView({ page, young }: { page: PlayQuestion; young: boolean }) {
  const say = useSay();
  return (
    <article className="assignment-slide story-page">
      <h2>{page.title}</h2>
      {page.text && <p className="story-words"><MathText text={page.text} /></p>}
      <SlideMedia picture={page.image} video={page.video} title={page.title || say("Page {n}", { n: page.index + 1 })} />
      <QuestionSound audio={page.audio} />
      {page.passage?.text && (page.image ? (
        // A page of a document: the words are already in its picture, so they open only for whoever wants them.
        <details className="story-long story-page-words">
          <summary>{say("The words on this page")}</summary>
          <LongText passage={page.passage} />
        </details>
      ) : <div className="story-long"><LongText passage={page.passage} /></div>)}
      <div className="story-tools"><ReadToMe page={page} young={young} /></div>
    </article>
  );
}

function LongText({ passage }: { passage: NonNullable<PlayQuestion["passage"]> }) {
  return (
    <>
      {passage.title?.trim() && <h3>{passage.title}</h3>}
      <p className="story-words">{passage.text}</p>
    </>
  );
}

/** A check question already answered: the question again and whether the student was right, never the answer. */
function PassedCheck({ page }: { page: StoryPage }) {
  const say = useSay();
  const q = page.question;
  return (
    <article className="assignment-slide story-page story-check">
      <PassageView passage={q.passage} />
      <h2><MathText text={q.text} /></h2>
      <Picture picture={q.image} className="slide-picture" />
      <SolidPicture solid={q.solid} />
      <p className="story-result">
        {page.correct === null ? say("You answered this")
          : page.correct ? <><Check aria-hidden="true" />{say("You got this right")}</>
          : <><X aria-hidden="true" />{say("Not quite right")}</>}
      </p>
    </article>
  );
}

/** The pages above the one being read, from the first. */
export function PassedPages({ pages, young, loading, error, onRetry }: {
  pages: StoryPage[];
  young: boolean;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  const say = useSay();
  return (
    <>
      {error && (
        <div className="alert alert-danger" role="alert">
          {say.known(error)}{" "}<button type="button" className="btn-inline" onClick={onRetry}>{say("Try again")}</button>
        </div>
      )}
      {loading && <PageShape label={say("Opening your story")} />}
      {pages.length > 0 && (
        <ol className="story-pages" aria-label={say("Pages you have read")}>
          {pages.map((page) => (
            <li key={page.question.index}>
              {page.question.type === "SLIDE" ? <StoryPageView page={page.question} young={young} /> : <PassedCheck page={page} />}
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

/** Where the student is. It takes the focus when the page opens, so a screen reader says it and the page scrolls to it. */
export function StoryPlace({ page }: { page: PlayQuestion }) {
  const say = useSay();
  return (
    <OpenedHere className="story-place">
      {say("Page {n} of {total}", { n: page.index + 1, total: page.total })}
      {page.title && <span className="sr-only">: {page.title}</span>}
    </OpenedHere>
  );
}

function OpenedHere({ className, children }: { className: string; children: React.ReactNode }) {
  const here = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    here.current?.focus({ preventScroll: true });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    here.current?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  }, []);
  return <p ref={here} tabIndex={-1} className={className}>{children}</p>;
}

/** The shape of the page to come. {@code label}: said to screen readers when this is all there is. */
export function PageShape({ label }: { label?: string }) {
  return (
    <div className="assignment-slide story-page story-shape" role={label ? "status" : undefined} aria-hidden={label ? undefined : true}>
      {label && <span className="sr-only">{label}</span>}
      <span className="story-shape-title" /><span className="story-shape-line" /><span className="story-shape-line" />
      <span className="story-shape-picture" />
    </div>
  );
}

/** The end. A story with nothing scored has no mark: it is finished. */
export function StoryEnd({ state, justFinished, signedIn }: { state: PlayState; justFinished: boolean; signedIn: boolean }) {
  const say = useSay();
  const top = () => {
    const first = document.querySelector<HTMLElement>(".story-title");
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: "start" });
  };
  const done = say("You finished this story");
  return (
    <section className="feedback neutral story-end">
      {justFinished ? <OpenedHere className="story-done">{done}</OpenedHere> : <p className="story-done">{done}</p>}
      {(state.scored ?? 0) > 0 && (
        <p className="pub-fb-note">{say("{n} of {total} check questions right", { n: state.correct, total: state.scored ?? 0 })}</p>
      )}
      <button type="button" className="btn btn-light story-again" onClick={top}><RotateCcw aria-hidden="true" />{say("Read it again")}<ArrowUp aria-hidden="true" /></button>
      {signedIn && <Link className="btn btn-primary story-again" href="/home">{say("Back to your home page")}</Link>}
    </section>
  );
}

