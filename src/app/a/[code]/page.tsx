"use client";

import { Podium, ToyFilter } from "@/components/ui/Toys";
import dynamic from "next/dynamic";
import Link from "next/link";
import { DiscussionBox } from "@/components/DiscussionBox";
import { PageShape, PassedPages, StoryEnd, StoryPageView, StoryPlace, useStoryPages } from "@/components/StoryReader";
import { isYoungReader } from "@/lib/story";
import { WhileYouWait } from "@/components/WhileYouWait";
import { WorkBox } from "@/components/WorkBox";
import { Check, Sprout, Volume2, VolumeX, X } from "lucide-react";
import { useParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { GameLook } from "@/components/live/GameLook";
import { BuildCards, Oasis, ResourceIcon } from "@/components/live/Oasis";
import { type ArcadeItem, type ArcadeWorld, breakTimeText, builtText, isPuzzle, plantedItem, puzzleStartText, showBreak, plantedText, waterLabel } from "@/lib/arcade";
import { lookBand } from "@/lib/gameLook";
import type { PieceNote } from "@/lib/soloPuzzle";
import { useGameSound } from "@/lib/gameSound";
import { ActivityRound } from "@/components/ActivityRound";
import { AnswerTile } from "@/components/Stage";
import { OwnerBrandMark, useOwnerBrand } from "@/components/OwnerBrand";
import { api, ApiError } from "@/lib/api";
import { BlanksForm, CategoriseForm, FreeTextForm, IdeasForm, MultiSelectForm, ScaleForm, SliderForm, TypeAnswerForm } from "@/components/AnswerInputs";
import { ACTIVITY_TYPES, ActivityAnswer, Answered, dueText, type HandedIn, handInText, nextPlace, PlayInfo, reviewRows, whenText, PlayState, tryText, type TypedAnswer, typedAnswer, type PowerUpState, type SkillGameChecked } from "@/lib/assignments";
import { QuizStars, SkillMarks } from "@/components/skill/SkillMarks";
import { SkillRoundLazy } from "@/components/skill/SkillRoundLazy";
import { FULL_MARKS } from "@/lib/skillGames/round";
import { activatePowerUp, POWER_UP_META, TIME_FREEZE_SECONDS, type PowerUpResult } from "@/lib/assignmentPowerUps";
import { gapCount, keyText, outcomeOf, pickOf } from "@/lib/questionTypes";
import { awayEpisodes } from "@/lib/focusCheck";
import { LoadingState } from "@/components/ui/States";
import { MathText } from "@/components/MathText";
import { PinForm } from "@/components/ImageQuestion";
import { DiagramForm } from "@/components/LabelDiagram";
import { DragWordsForm } from "@/components/DragWords";
import { HotTextForm, HotTextPassage } from "@/components/HotText";
import { QuestionSound } from "@/components/AudioField";
import { Picture } from "@/components/Picture";
import { isRemoved } from "@/lib/media";
import { PassageView, SlideMedia } from "@/components/live/SlideExtras";
import { QuestionSolid } from "@/components/live/Solid";
import { OfflineBanner } from "@/components/OfflineBanner";
import { TestClock } from "@/components/TestClock";
import { masteryLabel, TestResultsView } from "@/lib/standardSets";
import { ReaderSettings } from "@/components/ReaderSettings";
import { CalculatorButton } from "@/components/Calculator";
import { questionSpeech, ReadAloudButton } from "@/lib/readAloud";
import { useNumberKeys } from "@/lib/numberKeys";
import { RecordingBox } from "@/components/RecordingBox";
import { missingNumbers, needsRecording, stillMissing } from "@/lib/recordingRequired";
import { LanguagePicker } from "@/components/LanguagePicker";
import type { Key } from "@/lib/i18n";
import { useLocale } from "@/lib/useLocale";
import { SayProvider, useSay, useWords } from "@/lib/say";

/** Part run P23: a message in the student's language. */
type T = (key: Key, vars?: Record<string, string>) => string;

/** This device's key for the attempt at one assignment, kept so a reload carries on. */
/** Students can start or carry on: open, or past the due time with late work taken (gap 2). */
function startable(info: PlayInfo): boolean {
  return info.state === "OPEN" || info.state === "LATE";
}

/** Fetched only in an assignment with Cube Lines or Tower: every other one opens without it. */
const SoloPuzzle = dynamic(() => import("@/components/SoloPuzzle").then((m) => m.SoloPuzzle), {
  loading: () => <div style={{ minHeight: 100 }} />,
});

function keyName(code: string) {
  return "quiz.assignment." + code.toUpperCase();
}

function savedKey(code: string): string | null {
  try {
    return window.localStorage.getItem(keyName(code));
  } catch {
    return null;
  }
}

function saveKey(code: string, key: string | null) {
  try {
    if (key) window.localStorage.setItem(keyName(code), key);
    else window.localStorage.removeItem(keyName(code));
  } catch {
    // Storage blocked: a reload starts again (a signed-in student still carries on).
  }
}

/**
 * Doing an assignment from its link, open to everyone: at your own pace, no timer. Signed in at its school you do it as
 * yourself (and carry on from any device); otherwise with a nickname, unless it is for signed-in students only. Each
 * answer is checked on the server, then you see whether it was right before going on. Activity rounds (put in order,
 * match the pairs, flashcards) are played by {@link ActivityRound}; a flashcard goes straight on to the next card.
 */
export default function AssignmentPage() {
  const { code } = useParams<{ code: string }>();
  // Part run P23: the student's language for this screen (kept in this browser), Arabic right to left.
  const { locale, setLocale, t } = useLocale();
  const say = useWords(locale);
  const [info, setInfo] = useState<PlayInfo | null>(null);
  const [state, setState] = useState<PlayState | null>(null);
  const [feedback, setFeedback] = useState<(Answered & { chosen: number[] }) | null>(null);
  // The last round's type: the end screen speaks of cards after a set of flashcards.
  const [lastType, setLastType] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  // Part run P16: the places this page has sent a required recording for.
  const [sentRec, setSentRec] = useState<number[]>([]);
  const [lateNote, setLateNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [key, setKey] = useState<string | null>(null);
  // L2: per-standard results loaded after a test-mode hand-in.
  const [testResults, setTestResults] = useState<TestResultsView | null>(null);
  // Arcade (V64): the build break this device closed (by its answers count), the item just built, and its own error.
  const [breakClosedAt, setBreakClosedAt] = useState<number | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [buildError, setBuildError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  // Hand in at the end (gap 4): the review screen is open; each question's verdict once handed in.
  const [review, setReview] = useState(false);
  const [handed, setHanded] = useState<HandedIn["answers"] | null>(null);
  // G1a: power-up UI state — which shown choice indexes to dim (fifty_fifty) and extra timer seconds (time_freeze).
  const [dim, setDim] = useState<number[]>([]);
  const [frozenSeconds, setFrozenSeconds] = useState(0);
  useOwnerBrand(info?.brand);
  // A story: the pages passed stay above; a page turned here (not a story opened again) moves the reader along.
  const story = !!state?.story;
  const storyPages = useStoryPages(code, key, state);
  const [turnedHere, setTurnedHere] = useState(false);
  const world: ArcadeWorld | null = (feedback?.state ?? state)?.arcade ?? null;
  /** Whether a verdict is on the page now, for a reply that comes back later. */
  const reading = useRef(false);
  reading.current = feedback !== null;
  const puzzle = (feedback?.state ?? state)?.puzzle ?? null;
  const band = lookBand(world?.grade ?? puzzle?.grade);
  const { sound, muted, toggle } = useGameSound(band);
  // A break shows between questions, never over a verdict, until its time is up or the student goes back to questions.
  const inBreak = !!state && !feedback && showBreak(state.arcade) && breakClosedAt !== state.answered;
  const breakKey = inBreak && state ? state.answered : null;

  useEffect(() => {
    if (breakKey === null || !state?.arcade) return;
    const ends = Date.now() + state.arcade.breakSeconds * 1000;
    setSecondsLeft(state.arcade.breakSeconds);
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.ceil((ends - Date.now()) / 1000));
      setSecondsLeft(left);
      if (left === 0) {
        window.clearInterval(timer);
        setBreakClosedAt(breakKey);
      }
    }, 1000);
    return () => window.clearInterval(timer);
    // The countdown starts once per break: a build changes the state but not the break.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [breakKey]);

  async function build(item: ArcadeItem) {
    if (!key || busy) return;
    setBusy(true);
    setBuildError(null);
    try {
      const s = await api<PlayState>("/api/v1/assignments/play/" + code + "/build", {
        method: "POST", body: { attemptKey: key, item: item.code },
      });
      setState(s);
      setFresh(item.code);
      sound("build");
    } catch (err) {
      setBuildError(err instanceof ApiError ? err.message : t("errBuild"));
    }
    setBusy(false);
  }

  /** What the server says now. While a verdict is read it waits behind it, for the next question. */
  function showNow(now: PlayState) {
    if (!reading.current) {
      keep(now);
      return;
    }
    keepKey(now);
    // A reply that was overtaken by the answer's own must not bring the last question back.
    setFeedback((read) => read && (now.answered >= read.state.answered ? { ...read, state: now } : read));
  }

  /** Cube Lines and Tower: places one bead or block. {@code placed}: how many the page shows, so that a page behind places nothing. */
  async function placePiece(place: number, kind: number | null, placed: number): Promise<PieceNote> {
    try {
      const now = await api<PlayState>("/api/v1/assignments/play/" + code + "/piece", {
        method: "POST", body: { attemptKey: key, place, kind, placed },
      });
      showNow(now);
      if (!now.puzzle?.last) return { ok: false, message: "" };
      sound("build");
      return { ok: true, last: now.puzzle.last };
    } catch (err) {
      try {
        const now = await whereNow(err);
        if (now) showNow(now);
      } catch {
        // The refusal below is still what the student needs to know.
      }
      return { ok: false, message: err instanceof ApiError ? err.message : "" };
    }
  }

  function backToQuestions() {
    if (state) setBreakClosedAt(state.answered);
    setFresh(null);
    setBuildError(null);
  }

  const keepKey = useCallback((s: PlayState) => {
    if (!s.attemptKey) return;
    saveKey(code, s.attemptKey);
    setKey(s.attemptKey);
  }, [code]);
  const keep = useCallback((s: PlayState) => {
    keepKey(s);
    setState(s);
  }, [keepKey]);

  useEffect(() => {
    api<PlayInfo>("/api/v1/assignments/play/" + code).then(async (i) => {
      setInfo(i);
      const k = savedKey(code);
      if (k && i.joinAs !== "SIGNED_IN") {
        try {
          setKey(k);
          setState(await api<PlayState>("/api/v1/assignments/play/" + code + "/state", { method: "POST", body: { attemptKey: k } }));
        } catch {
          saveKey(code, null);
          setKey(null);
        }
      }
    }).catch((e: unknown) => setError(e instanceof ApiError ? e.message : t("errOpen")));
  }, [code]);

  async function start(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      keep(await api<PlayState>("/api/v1/assignments/play/" + code + "/start", { method: "POST", body: { nickname } }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("errStart"));
    }
    setBusy(false);
  }

  /** Hand in at the end: shows question {@code index} (back, or skipping ahead), or the review screen for null. */
  async function goTo(index: number | null) {
    if (!state || busy) return;
    setError(null);
    if (index === null) {
      setReview(true);
      return;
    }
    setBusy(true);
    try {
      setState(await api<PlayState>("/api/v1/assignments/play/" + code + "/question", {
        method: "POST", body: { attemptKey: key, index },
      }));
      setReview(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("errQuestion"));
    }
    setBusy(false);
  }

  /** Hand in at the end: saves the answer without marking it, then goes on to the next question or the review screen. */
  async function saveDraft(index: number, given: { choice: number } | ActivityAnswer | TypedAnswer) {
    if (!state) return;
    setBusy(true);
    setError(null);
    try {
      const s = await api<PlayState>("/api/v1/assignments/play/" + code + "/draft", {
        method: "POST", body: { attemptKey: key, index, ...given },
      });
      const next = nextPlace(index, s.total);
      if (next === null) {
        setState(s);
        setReview(true);
      } else {
        setState(await api<PlayState>("/api/v1/assignments/play/" + code + "/question", {
          method: "POST", body: { attemptKey: key, index: next },
        }));
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("errSave"));
    }
    setBusy(false);
  }

  /** Hand in at the end: every answer is marked now; skipped questions count as wrong. */
  async function handInAll() {
    if (!state || busy) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<HandedIn>("/api/v1/assignments/play/" + code + "/hand-in", {
        method: "POST", body: { attemptKey: key, note: state.late && lateNote.trim() ? lateNote.trim() : undefined },
      });
      setHanded(r.answers);
      setReview(false);
      setState(r.state);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("errHandIn"));
    }
    setBusy(false);
  }

  /** What an answer brought to the screen besides its verdict. */
  function announce(r: Answered, type: string) {
    setLastType(type);
    setFresh(r.arcade?.planted ? plantedItem(r.state.arcade, r.arcade.planted)?.code ?? null : null);
    if (r.arcade?.planted) sound("build");
  }

  async function checkGame(work: Record<string, unknown>): Promise<SkillGameChecked> {
    const index = state?.question?.index ?? 0;
    const send = (attemptKey: string | null) => api<SkillGameChecked>("/api/v1/assignments/play/" + code + "/check", {
      method: "POST", body: { attemptKey, index, work },
    });
    const checked = await send(key).catch(async (failed: unknown) => {
      const now = await whereNow(failed);
      if (!now) throw failed;
      const isStillAsked = !now.finished && (now.handIn || now.answered === index);
      if (!isStillAsked) {
        // The check that solved it was counted, but its reply was lost: on to where the server is.
        showNow(now);
        throw failed;
      }
      keepKey(now);
      return send(now.attemptKey ?? key);
    });
    if (state?.handIn && !checked.free) setState((s) => s && { ...s, saved: [...new Set([...(s.saved ?? []), index])] });
    return checked;
  }

  /** Handed in at the end, the round is marked with the rest; otherwise its verdict came with the last check. */
  function gameSolved({ answered }: SkillGameChecked) {
    if (!state?.question) return;
    if (!answered) return void goTo(nextPlace(state.question.index, state.total));
    announce(answered, state.question.type);
    setFeedback({ ...answered, chosen: [] });
  }

  async function answer(given: { choice: number } | ActivityAnswer | TypedAnswer) {
    if (!state?.question || busy || feedback) return;
    if (state.handIn) {
      await saveDraft(state.question.index, given);
      return;
    }
    const type = state.question.type;
    const slide = (state.question.pick ?? pickOf(type)) === "none";
    const onPicture = (state.question.pick ?? pickOf(type)) === "point" || (state.question.pick ?? pickOf(type)) === "label";
    const gone = onPicture && isRemoved(state.question.image ?? { url: null });
    setBusy(true);
    setError(null);
    try {
      const asked = state.question;
      const send = (attemptKey: string | null) => api<Answered>("/api/v1/assignments/play/" + code + "/answer", {
        method: "POST", body: { attemptKey, index: asked.index, ...given },
      });
      const r = await send(key).catch(async (failed: unknown) => {
        const now = story || asked.type === "SKILL_GAME" ? await whereNow(failed) : null;
        if (!now) throw failed;
        showNow(now);
        // Read further elsewhere: show that page. Otherwise the same answer goes again, with this device's new key.
        return now.answered === asked.index && !now.finished ? send(now.attemptKey ?? key) : null;
      });
      if (!r) {
        setBusy(false);
        return;
      }
      if (story) setTurnedHere(true);
      // A check question joins the pages above once its verdict has been read (next).
      if (story && (slide || gone || type === "CARD")) storyPages.turned({ question: asked, correct: null });
      announce(r, type);
      // A slide, a flashcard, or a pin question whose picture was removed has nothing to show after it.
      if (type === "CARD" || slide || gone) setState(r.state);
      else setFeedback({ ...r, chosen: "choice" in given ? [given.choice] : "choices" in given ? given.choices : [] });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("errSave"));
    }
    setBusy(false);
  }

  /**
   * A story or a puzzle carried on somewhere else: a signed-in student's key moves to this device again, and another tab's
   * progress is picked up. It never starts a new attempt, which would use up a try. Null when that is not what went wrong.
   */
  async function whereNow(failed: unknown): Promise<PlayState | null> {
    if (!(failed instanceof ApiError)) return null;
    const moved = failed.status === 404 && info?.joinAs === "SIGNED_IN";
    const behind = ["wrong_question", "finished", "board_moved_on"].includes(failed.code ?? "");
    if (!moved && !behind) return null;
    return api<PlayState>("/api/v1/assignments/play/" + code + (moved ? "/start" : "/state"), {
      method: "POST", body: moved ? { carryOn: true } : { attemptKey: key },
    });
  }

  function next() {
    if (!feedback) return;
    if (story && state?.question) storyPages.turned({ question: state.question, correct: feedback.counted === false ? null : feedback.correct });
    setState(feedback.state);
    setFeedback(null);
    setDim([]);
    setFrozenSeconds(0);
  }

  async function activatePU(name: string) {
    if (!key || !state?.question || busy || feedback) return;
    setBusy(true);
    setError(null);
    try {
      const r = await activatePowerUp(code, key, name);
      setDim(r.dim);
      if (name === "time_freeze") setFrozenSeconds((s) => s + TIME_FREEZE_SECONDS);
      setState((prev) => prev ? { ...prev, powerUpState: r.state } : prev);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not use power-up. Try again.");
    }
    setBusy(false);
  }

  const handInMode = !!state?.handIn && !state.finished;
  // Test mode (gap 14): the focus check. Each trip away from the page is reported once; nothing says right or wrong.
  const testing = !!state?.testMode && !state.finished && !!key;
  useEffect(() => {
    if (!testing) return;
    const watch = awayEpisodes(() => {
      api("/api/v1/assignments/play/" + code + "/focus", { method: "POST", body: { attemptKey: key } }).catch(() => undefined);
    });
    const onVisibility = () => (document.visibilityState === "hidden" ? watch.leave() : watch.back());
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", watch.leave);
    window.addEventListener("focus", watch.back);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", watch.leave);
      window.removeEventListener("focus", watch.back);
    };
  }, [testing, code, key]);
  // L2: fetch per-standard test results once the student has handed in a test-mode assignment.
  useEffect(() => {
    if (!state?.testMode || !state.finished) return;
    api<TestResultsView>("/api/v1/assignments/" + encodeURIComponent(code) + "/attempts/me/test-results")
      .then(setTestResults)
      .catch(() => setTestResults(null));
  }, [state?.testMode, state?.finished, code]);

  const q = review && handInMode ? null : state?.question ?? null;
  // The saved choice of a one-pick question shows as chosen, and can be changed.
  const draftChoice = handInMode && typeof state?.draft?.answer?.choice === "number" ? state.draft.answer.choice as number : null;
  // Keyboard-only play (Part item A1): 1 is the first answer of a one-pick question (lib/numberKeys).
  useNumberKeys((n) => {
    const open = state?.question ?? null;
    if (!open || feedback || busy || inBreak || ACTIVITY_TYPES.includes(open.type)) return false;
    if ((open.pick ?? pickOf(open.type)) !== "one" || n < 1 || n > open.choices.length) return false;
    answer({ choice: n - 1 });
    return true;
  });
  const activity = q !== null && ACTIVITY_TYPES.includes(q.type);
  const pick = q ? q.pick ?? pickOf(q.type) : "one";
  const pinGone = (pick === "point" || pick === "label") && isRemoved(q?.image ?? { url: null });
  const outcome = feedback ? outcomeOf({ answered: true, correct: feedback.correct, fraction: feedback.fraction, counted: feedback.counted }) : null;
  const rightChoices = feedback ? feedback.correctIndexes ?? (feedback.correctIndex >= 0 ? [feedback.correctIndex] : []) : [];
  const comesBack = !!feedback?.comesBack;
  const retry = feedback && (feedback.tryNumber ?? 1) > 1;
  const answerWords = feedback && q && !comesBack && (outcome === "wrong" || outcome === "partial")
    && (pick === "text" || pick === "number" || pick === "many" || pick === "categorise" || pick === "blanks" || pick === "label" || pick === "words" || pick === "hot" || pick === "skill")
    ? keyText(q.type, feedback.key, q.choices, rightChoices, q.slider?.step ?? 1, say) : null;
  // A puzzle is a question like any other in a quiz (Wave 1b); matching and flashcards stay activity rounds.
  const step = q?.type === "CARD" ? "Card" : activity && q?.type !== "PUZZLE" ? "Round" : "Question";
  return (
    <SayProvider locale={locale}>
    <div className={story && isYoungReader(info?.grade) ? "stage story-young" : "stage"}>
      <div className="stage-bar">
        <OwnerBrandMark brand={info?.brand} />
        <span className="spacer" />
        {world && !world.auto && (
          <span className="status-pill oasis-water" aria-label={waterLabel(world.water, world.game, say)}>
            <ResourceIcon game={world.game} />{world.water}
          </span>
        )}
        {world && world.auto && (
          <span className="status-pill oasis-water" aria-label={builtText(world, say)}>
            <Sprout className="inline-icon" aria-hidden="true" />{say("{n} of {total}", { n: world.built, total: world.total })}
          </span>
        )}
        {(world || puzzle) && (
          <button type="button" className="btn btn-light btn-sm" onClick={toggle} aria-pressed={muted}
                  aria-label={muted ? t("soundIsOff") : t("soundIsOn")}>
            {muted ? <VolumeX className="inline-icon" aria-hidden="true" /> : <Volume2 className="inline-icon" aria-hidden="true" />}
          </button>
        )}
        {testing && <span className="status-pill">{t("testPill")}</span>}
        {handInMode && state?.endsAt && <TestClock endsAt={frozenSeconds > 0 ? new Date(new Date(state.endsAt).getTime() + frozenSeconds * 1000).toISOString() : state.endsAt} onUp={() => void handInAll()} />}
        {state && !handInMode && !state.testMode && !story && <span className="status-pill">{t("points", { n: String((feedback?.state ?? state).score) })}</span>}
        <Link className="btn btn-light pub-leave" href="/">{t("leave")}</Link>
      </div>
      <main className="stage-main pub-play-main">
        <OfflineBanner where="assignment" />
        {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        {!info && !error && <LoadingState label={t("openingAssignment")} />}

        {info && !state && (
          <>
          <ToyFilter />
          <Podium />
          <div className="pin-box stack pub-start">
            <div>
              <LanguagePicker locale={locale} onChange={setLocale} label={t("language")} />
              <p className="muted">{info.workspaceName} · {info.story ? say("{n} pages", { n: info.questions }) : t("questionCount", { n: String(info.questions) })}{info.dueAt && <> · {dueText(info.dueAt, say)}</>}</p>
              <h1 className="pub-start-title">{info.title}</h1>
            </div>
            {info.state === "CLOSED" && <div className="alert alert-warning">{t("closedNote")}</div>}
            {info.state === "NOT_YET" && (
              <div className="alert alert-warning">
                {t("notYetNote")}{info.opensAt && <> {t("opensNote", { when: whenText(info.opensAt, say) })}</>}
              </div>
            )}
            {info.state === "LATE" && (
              <div className="alert alert-warning">
                {info.dueAt ? t("dueWas", { when: whenText(info.dueAt, say) }) : null} {t("lateNote")}
              </div>
            )}
            {info.testMode && (
              <div className="alert alert-warning">
                <strong>{t("testTitle")}</strong> {t("testNote")}
              </div>
            )}
            {info.game === "OASIS" && (
              <p className="pub-flush">{t("oasisNote")}</p>
            )}
            {info.game === "PEARL_DIVE" && (
              <p className="pub-flush">{t("pearlNote")}</p>
            )}
            {info.game === "CARAVAN" && (
              <p className="pub-flush">{t("caravanNote")}</p>
            )}
            {isPuzzle(info.game) && <p className="pub-flush">{puzzleStartText(info.game, say)}</p>}
            {startable(info) && info.joinAs === "SIGNED_IN" && (
              <>
                <p>{t("doingAs", { name: info.name ?? "" })}</p>
                <button className="btn btn-primary btn-block pub-play-btn" type="button" disabled={busy} onClick={() => start()}>
                  {busy ? t("opening") : t("start")}
                </button>
              </>
            )}
            {startable(info) && info.joinAs === "GUEST" && (
              <form className="stack" onSubmit={start}>
                <label htmlFor="nickname" className="pub-nick-label">{t("yourName")}</label>
                <input id="nickname" type="text" autoComplete="nickname" value={nickname} maxLength={20} autoFocus
                       onChange={(e) => { setNickname(e.target.value); setError(null); }}
                       className="pub-nick-input" placeholder={t("namePlaceholder")} />
                <p className="hint pub-start-hint">{t("nameHint")}</p>
                <button className="btn btn-primary btn-block pub-play-btn" type="submit"
                        disabled={busy || nickname.trim().length < 2}>
                  {busy ? t("starting") : t("start")}
                </button>
              </form>
            )}
            {startable(info) && info.joinAs === "SIGN_IN_FIRST" && (
              <>
                <div className="alert alert-warning">
                  {t("signInFirst", { school: info.workspaceName })}
                </div>
                {info.signInUrl && <a className="btn btn-primary pub-play-btn" href={info.signInUrl}>{t("signInSchool")}</a>}
              </>
            )}
          </div>
          </>
        )}

        {state && story && (
          <>
            <h1 className="story-title" tabIndex={-1}>{state.title}</h1>
            <ReaderSettings />
            <PassedPages pages={storyPages.pages} young={isYoungReader(info?.grade)} loading={storyPages.loading} error={storyPages.error}
                         onRetry={storyPages.retry} />
          </>
        )}
        {q && story && !storyPages.loading && pick === "none" && (
          <Fragment key={q.index}>
            <StoryPlace page={q} />
            <StoryPageView page={q} young={isYoungReader(info?.grade)} />
            <div className="row pub-center-row">
              <button type="button" className="btn btn-primary pub-play-btn" disabled={busy} onClick={() => answer(typedAnswer.seen())}>
                {busy ? t("opening") : t("continue")}
              </button>
            </div>
            {busy && <PageShape />}
          </Fragment>
        )}
        {q && story && !storyPages.loading && pick !== "none" && !feedback && <StoryPlace key={q.index} page={q} />}

        {state && inBreak && state.arcade && (
          <GameLook grade={state.arcade.grade} kind="compact" className="oasis-look">
            <section className="stack" aria-labelledby="oasis-break-title">
              <div className="oasis-break-bar">
                <h2 id="oasis-break-title">{state.finished ? say("Last build break") : say("Build break")}</h2>
                <span className="oasis-water"><ResourceIcon game={state.arcade.game} />{waterLabel(state.arcade.water, state.arcade.game, say)}</span>
                <span className="oasis-timer" role="timer" aria-live="off">{breakTimeText(secondsLeft, say)}</span>
              </div>
              <Oasis world={state.arcade} band={band} variant="break" fresh={fresh} />
              {buildError && <div className="alert alert-danger" role="alert">{say.known(buildError)}</div>}
              <BuildCards world={state.arcade} busy={busy} onBuild={build} />
              <div className="row pub-center-row">
                <button type="button" className="btn btn-primary pub-play-btn" onClick={backToQuestions}>
                  {state.finished ? t("seeHowYouDid") : say("Back to questions")}
                </button>
              </div>
            </section>
          </GameLook>
        )}

        {puzzle && q && <SoloPuzzle puzzle={puzzle} turn={feedback?.puzzle ?? null} finished={false} onPlace={placePiece} />}

        {state && q && activity && !inBreak && !(story && storyPages.loading) && (
          <>
            <div className="assignment-progress" hidden={story}>
              <span>{t(step === "Card" ? "cardOf" : step === "Round" ? "roundOf" : "questionOf", { n: String(q.index + 1), total: String(q.total) })}{tryText(q.tryNumber, say) && <span className="chip try-chip">{tryText(q.tryNumber, say)}</span>}</span>
              <span>{handInMode ? savedText(state, t) : q.type === "CARD" ? t("knownSoFar", { n: String(state.correct) }) : t("pointsSoFar", { n: String(state.score) })}</span>
            </div>
            {handInMode && <HandInBar state={state} index={q.index} busy={busy} onGo={goTo} t={t} />}
            {handInMode && key && needsRecording(state, q.index) && (
              <div className="card"><RecordingBox key={"need-" + q.index} code={code} attemptKey={key} index={q.index} required
                                                   onSent={() => setSentRec((s) => [...s, q.index])} /></div>
            )}
            {feedback && (
              <div className={"feedback assignment-feedback " + (feedback.correct ? "ok" : comesBack ? "neutral" : "no")} role="status">
                {feedback.correct ? <><Check className="inline-icon" aria-hidden="true" />{t("allRight")}</>
                  : comesBack ? t("notQuiteYet")
                  : <><X className="inline-icon" aria-hidden="true" />{t("partsRight", { right: String(feedback.right), parts: String(feedback.parts) })}</>}
                {feedback.points > 0 && !story && <div className="pub-fb-points">{t("plusPoints", { n: String(feedback.points) })}</div>}
                <ArcadeVerdict feedback={feedback} />
                {comesBack && <div className="pub-fb-note">{t("comesBack")}</div>}
                {retry && feedback.correct && <div className="pub-fb-note">{t("rightThisTime")}</div>}
              </div>
            )}
            {q.visual && <span className="question-visual-big" aria-hidden="true">{q.visual}</span>}
            <div className="question-text"><MathText text={q.text} /></div>
            {!feedback && <QuestionSound audio={q.audio} dark />}
            {!feedback && <PassageView passage={q.passage} />}
            {q.type !== "CARD" || !feedback ? (
              <ActivityRound key={q.index} q={q} feedback={feedback} busy={busy} onAnswer={answer} />
            ) : null}
            {feedback?.explanation && <div className="card">{feedback.explanation}</div>}
            {feedback?.steps && <Steps steps={feedback.steps} />}
            {feedback && (
              <div className="row pub-center-row">
                <button type="button" className="btn btn-primary pub-play-btn" onClick={next} autoFocus>
                  {story ? t("continue") : feedback.state.finished ? t("seeHowYouDid") : step === "Question" ? t("nextQuestion") : t("nextRound")}
                </button>
              </div>
            )}
          </>
        )}

        {state && q && !activity && pick === "none" && !inBreak && !story && (
          <>
            <div className="assignment-progress">
              <span>{t("nOfTotal", { n: String(q.index + 1), total: String(q.total) })}</span>
              <span>{handInMode ? savedText(state, t) : rightSoFar(state, t)}</span>
            </div>
            {handInMode && <HandInBar state={state} index={q.index} busy={busy} onGo={goTo} t={t} />}
            {handInMode && key && needsRecording(state, q.index) && (
              <div className="card"><RecordingBox key={"need-" + q.index} code={code} attemptKey={key} index={q.index} required
                                                   onSent={() => setSentRec((s) => [...s, q.index])} /></div>
            )}
            <article className="assignment-slide">
              <h1>{q.title}</h1>
              {q.text && <p><MathText text={q.text} /></p>}
              <SlideMedia picture={q.image} video={q.video} title={q.title ?? say("Slide")} />
              <QuestionSound audio={q.audio} />
              <PassageView passage={q.passage} />
            </article>
            <div className="row pub-center-row">
              <button type="button" className="btn btn-primary pub-play-btn" disabled={busy} onClick={() => answer(typedAnswer.seen())} autoFocus>
                {busy ? t("opening") : t("continue")}
              </button>
            </div>
          </>
        )}

        {state && q && !activity && pick !== "none" && !feedback && !inBreak && !(story && storyPages.loading) && (
          <>
            <div className="assignment-progress" hidden={story}>
              <span>{t("questionOf", { n: String(q.index + 1), total: String(q.total) })}{tryText(q.tryNumber, say) && <span className="chip try-chip">{tryText(q.tryNumber, say)}</span>}</span>
              <span>{handInMode ? savedText(state, t) : rightSoFar(state, t)}</span>
            </div>
            {handInMode && <HandInBar state={state} index={q.index} busy={busy} onGo={goTo} t={t} />}
            {handInMode && key && needsRecording(state, q.index) && (
              <div className="card"><RecordingBox key={"need-" + q.index} code={code} attemptKey={key} index={q.index} required
                                                   onSent={() => setSentRec((s) => [...s, q.index])} /></div>
            )}
            {/* G1a: power-up bar — shown when the grade profile offers power-ups for this attempt. */}
            {state.powerUpState && !state.finished && (
              <PowerUpBar pup={state.powerUpState} hasChoices={!q.game} busy={busy} onActivate={activatePU} />
            )}
            {/* Gap 10: a clip to watch first, shown above the question. */}
            {q.video && <SlideMedia video={q.video} title={say("Question {n}", { n: q.index + 1 })} />}
            <PassageView passage={q.passage} />
            {q.visual && <span className="question-visual-big" aria-hidden="true">{q.visual}</span>}
            <div className="question-text-row">
              <div className="question-text"><MathText text={q.text} /></div>
              <ReadAloudButton text={questionSpeech(q.text, q.choices, q.choiceImages)} />
            </div>
            {!story && <ReaderSettings />}
            <CalculatorButton />
            {pick !== "point" && pick !== "label" && <Picture picture={q.image} className="stage-q-picture" main />}
            <QuestionSound audio={q.audio} dark />
            <QuestionSolid key={"solid" + q.index} solid={q.solid} letters={q.choices.filter((_, i) => !busy && !dim.includes(i))}
                           onAnswer={pick === "one" ? (letter) => answer({ choice: q.choices.indexOf(letter) }) : undefined} />
            {pick === "one" && (
              <div className="answer-grid">
                {q.choices.map((c, i) => <AnswerTile key={i} index={i} text={c} picture={q.choiceImages?.[i]} disabled={busy || dim.includes(i)} keyNumber={i + 1}
                                                     state={dim.includes(i) ? "dim" : draftChoice === i ? "chosen" : undefined} onClick={() => !dim.includes(i) && answer({ choice: i })} />)}
              </div>
            )}
            {pick === "many" && (
              <MultiSelectForm key={q.index} variant="stage" choices={q.choices} pictures={q.choiceImages ?? undefined} busy={busy} onSubmit={(c) => answer(typedAnswer.choices(c))} />
            )}
            {pick === "text" && <TypeAnswerForm key={q.index} variant="stage" busy={busy} onSubmit={(t) => answer(typedAnswer.text(t))} />}
            {pick === "point" && q.image && !pinGone && (
              <PinForm key={q.index} variant="stage" image={q.image} busy={busy} onSubmit={(point) => answer(typedAnswer.point(point))} />
            )}
            {(pick === "point" || pick === "label") && pinGone && (
              // Its picture was removed after the quiz was assigned (decision O3): nothing to pin on, so it is passed over.
              <div className="activity-panel stack pin-form">
                {q.image && <Picture picture={q.image} className="stage-q-picture" main />}
                <p className="hint pub-flush">
                  {t("pictureRemoved")}
                </p>
                <button type="button" className="btn btn-primary activity-check" disabled={busy} onClick={() => answer(typedAnswer.seen())}>
                  {busy ? t("sending") : t("goToNext")}
                </button>
              </div>
            )}
            {pick === "ideas" && (
              <IdeasForm key={q.index} variant="stage" busy={busy} maxLength={q.maxLength ?? 40}
                         onSubmit={(ideas) => answer({ answer: { ideas } })} />
            )}
            {pick === "scale" && q.scale && (
              <ScaleForm key={q.index} variant="stage" scale={q.scale} busy={busy} onSubmit={(v) => answer(typedAnswer.value(v))} />
            )}
            {(pick === "word" || pick === "long") && (
              <FreeTextForm key={q.index} variant="stage" long={pick === "long"} max={q.maxLength ?? (pick === "long" ? 250 : 20)}
                            busy={busy} onSubmit={(t) => answer(typedAnswer.text(t))} />
            )}
            {pick === "number" && q.slider && (
              <SliderForm key={q.index} variant="stage" slider={q.slider} busy={busy} onSubmit={(v) => answer(typedAnswer.value(v))} />
            )}
            {pick === "label" && q.categorise?.spots && q.image && !pinGone && (
              <DiagramForm key={q.index} variant="stage" image={q.image} busy={busy}
                           data={{ spots: q.categorise.spots, labels: q.categorise.items }}
                           onSubmit={(c) => answer(typedAnswer.categories(c))} />
            )}
            {pick === "categorise" && q.categorise && (
              <CategoriseForm key={q.index} variant="stage" data={q.categorise} busy={busy}
                              onSubmit={(c) => answer(typedAnswer.categories(c))} />
            )}
            {pick === "words" && (
              <DragWordsForm key={q.index} variant="stage" passage={q.text} busy={busy}
                             data={{ count: gapCount(q.text), words: q.items ?? [] }}
                             onSubmit={(b) => answer(typedAnswer.blanks(b))} />
            )}
            {pick === "blanks" && (
              <BlanksForm key={q.index} variant="stage" sentence={q.text} busy={busy}
                          blanks={{ count: gapCount(q.text), maxLength: q.maxLength ?? 30 }}
                          onSubmit={(b) => answer(typedAnswer.blanks(b))} />
            )}
            {pick === "skill" && q.game && (
              <SkillRoundLazy key={q.index + ":" + (q.tryNumber ?? 1)} game={q.game} ask={checkGame} onSolved={gameSolved}
                              onGiveUp={handInMode ? undefined : () => void answer(typedAnswer.seen())} />
            )}
            {pick === "hot" && (
              <HotTextForm key={q.index} variant="stage" passage={q.text} choices={q.choices} busy={busy}
                           onSubmit={(c) => answer(typedAnswer.choices(c))} />
            )}
          </>
        )}

        {state && q && !activity && pick !== "none" && feedback && (
          <>
            <div className={"feedback assignment-feedback " + (comesBack ? "neutral" : outcome === "correct" || outcome === "partial" ? "ok" : outcome === "vote" ? "neutral" : "no")}
                 role="status">
              {comesBack ? t("notQuiteYet")
                : outcome === "correct" ? <><Check className="inline-icon" aria-hidden="true" />{t("correct")}</>
                : outcome === "partial" ? <><Check className="inline-icon" aria-hidden="true" />{t("partlyRight")}</>
                : outcome === "vote" ? t("thanksVoting")
                : <><X className="inline-icon" aria-hidden="true" />{t("notQuite")}</>}
              {!story && !comesBack && !retry && (outcome === "correct" || outcome === "partial") && <div className="pub-fb-points">{t("plusPoints", { n: String(feedback.points) })}</div>}
              {comesBack && <div className="pub-fb-note">{t("comesBack")}</div>}
              {retry && !comesBack && (outcome === "correct" || outcome === "partial") && (
                <div className="pub-fb-note">{t("rightThisTime")}</div>
              )}
              {q.type === "SKILL_GAME" && !comesBack && <SkillMarks marks={Math.round((feedback.fraction ?? 0) * FULL_MARKS)} />}
              {answerWords && <div className="pub-fb-note">{t("theAnswer", { answer: answerWords })}</div>}
              <ArcadeVerdict feedback={feedback} />
            </div>
            {feedback.arcade?.planted && feedback.state.arcade && (
              <GameLook grade={feedback.state.arcade.grade} kind="compact" className="oasis-look">
                <Oasis world={feedback.state.arcade} band={band} variant="mini" fresh={fresh} />
              </GameLook>
            )}
            <div className="question-text"><MathText text={q.text} /></div>
            <Picture picture={q.image} className="stage-q-picture" />
            <QuestionSolid key={"solid" + q.index} solid={q.solid} />
            {(pick === "one" || pick === "many") && (
              <div className="answer-grid">
                {q.choices.map((c, i) => (
                  // The right answers are marked (none in a poll); the student's own choices stay visible; the rest fade.
                  <AnswerTile key={i} index={i} text={c} picture={q.choiceImages?.[i]}
                              state={rightChoices.includes(i) && outcome !== "vote" ? "correct" : feedback.chosen.includes(i) ? "chosen" : "dim"} />
                ))}
              </div>
            )}
            {pick === "hot" && (
              <HotTextPassage text={q.text} words={q.choices}
                              picked={q.choices.map((_, i) => i).filter((i) => rightChoices.includes(i) || feedback.chosen.includes(i))} />
            )}
            {feedback.explanation && <div className="card">{feedback.explanation}</div>}
            {feedback.steps && <Steps steps={feedback.steps} />}
            {key && state.question && !comesBack && needsRecording(state, state.question.index) && (
              <div className="card"><RecordingBox key={"need-" + state.question.index} code={code} attemptKey={key} index={state.question.index}
                                                   required onSent={() => setSentRec((s) => [...s, (state.question as { index: number }).index])} /></div>
            )}
            {key && state.question && !retry && !comesBack && <WorkBox key={state.question.index} code={code} attemptKey={key} index={state.question.index} />}
            {key && state.question && !retry && !comesBack && <DiscussionBox key={"d" + state.question.index} code={code} attemptKey={key} index={state.question.index} />}
            <div className="row pub-center-row">
              <button type="button" className="btn btn-primary pub-play-btn" onClick={next} autoFocus
                      disabled={!!key && !!state.question && !comesBack && stillMissing(state, state.question.index, sentRec)}>
                {story ? t("continue") : feedback.state.finished ? t("seeHowYouDid") : t("nextQuestion")}
              </button>
            </div>
          </>
        )}

        {state && review && handInMode && (
          <section className="stack hand-in-review" aria-labelledby="review-title">
            <h1 id="review-title" className="pub-start-title">{t("checkAnswers")}</h1>
            {missingNumbers(state, sentRec).length > 0 && (
              <p className="alert alert-warning" role="status">
                {t("needRecording", { list: missingNumbers(state, sentRec).join(", ") })}
              </p>
            )}
            <p className="pub-flush">{handInText(state.total, state.saved, say)}</p>
            <ol className="hand-in-list">
              {reviewRows(state.total, state.saved).map((row) => (
                <li key={row.index}>
                  <button type="button" className={"hand-in-row" + (row.saved ? "" : " skipped")} disabled={busy}
                          onClick={() => goTo(row.index)}>
                    <span>{say("Question {n}", { n: row.index + 1 })}</span>
                    <span className={"chip" + (row.saved ? "" : " chip-warn")}>{row.saved ? t("answered") : t("skipped")}</span>
                  </button>
                </li>
              ))}
            </ol>
            <p className="hand-in-note">{t("chooseToChange")}</p>
            {state.late && (
              <label className="stack late-note-field">
                <span>{t("lateNoteLabel")}</span>
                <textarea value={lateNote} onChange={(e) => setLateNote(e.target.value)} maxLength={300}
                          placeholder={t("lateNotePlaceholder")} rows={2} />
              </label>
            )}
            <div className="row pub-center-row">
              <button type="button" className="btn btn-primary pub-play-btn" disabled={busy} onClick={handInAll}>
                {busy ? t("handingIn") : skippedCount(state) > 0 ? t("handInSkipped", { n: String(skippedCount(state)) }) : t("handIn")}
              </button>
            </div>
          </section>
        )}

        {state && story && !q && <StoryEnd state={state} justFinished={turnedHere} signedIn={info?.joinAs === "SIGNED_IN"} />}
        {state && !q && !inBreak && !(review && handInMode) && !story && (
          <div className="feedback neutral">
            {state.testMode ? t("handedIn", { name: state.name }) : t("doneName", { name: state.name })}
            <div className="pub-fb-note">
              {state.testMode ? (
                testResults
                  ? <TestResultsPanel results={testResults} />
                  : <>{t("teacherWillShare")}</>
              ) : state.cards !== undefined
                ? (state.scored === 0 && state.cards > 0
                  ? <>{say("You knew {n} of {total} cards. Go back over the others another time.", { n: state.cardsKnown ?? 0, total: state.cards })}</>
                  : state.scored === 0
                    ? <>{say("{n} points", { n: state.score })}</>
                    : <>{say("{n} of {total} right", { n: state.correct, total: state.scored ?? state.total })} · {say("{n} points", { n: state.score })}
                      {state.cards > 0 && <> · {say("you knew {n} of {total} cards", { n: state.cardsKnown ?? 0, total: state.cards })}</>}</>)
                : lastType === "CARD"
                  ? <>{say("You knew {n} of {total} cards. Go back over the others another time.", { n: state.correct, total: state.total })}</>
                  : <>{t("partsRight", { right: String(state.correct), parts: String(state.scored ?? state.total) })} · {t("pointsCount", { n: String(state.score) })}</>}
            </div>
            {state.percent != null && <QuizStars percent={state.percent} />}
            {state.targetCorrect !== undefined && state.targetCorrect !== null
              && (state.rightInTheEnd ?? state.correct) >= state.targetCorrect && (
              <div className="pub-fb-small">{say("You reached the goal of {targetCorrect} right, so that was the end of it.", { targetCorrect: state.targetCorrect })}</div>
            )}
            {state.attemptsLeft !== undefined && state.attemptsLeft !== null && (
              <div className="pub-fb-small">
                {state.attemptsLeft > 0
                  ? <>{state.attemptsLeft === 1 ? say("You can take this assignment one more time: open the link again when you're ready.") : say("You can take this assignment {n} more times: open the link again when you're ready.", { n: state.attemptsLeft })}</>
                  : <>{say("That was your last attempt at this assignment. Your teacher can give you another if you need one.")}</>}
              </div>
            )}
            {handed && handed.length > 0 && (
              <ol className="hand-in-list hand-in-results" aria-label={t("howEach")}>
                {handed.map((a, i) => (
                  <li key={i} className="hand-in-row">
                    <span>{t("questionOf", { n: String(i + 1), total: String(handed.length) })}</span>
                    <span className={"chip " + (a.correct ? "chip-ok" : a.counted === false ? "" : "chip-warn")}>
                      {a.counted === false ? t("notMarked") : a.correct ? t("right") : (a.fraction ?? 0) > 0 ? t("partlyRight") : t("notRight")}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            <div className="pub-fb-small">{t("teacherSees")}</div>
            {state.arcade && (
              <GameLook grade={state.arcade.grade} kind="compact" className="oasis-look oasis-done">
                <Oasis world={state.arcade} band={band} variant="finish" fresh={fresh} />
              </GameLook>
            )}
            {/* Part run P5: only when the teacher left the mini-game on (an older API sends nothing: shown). */}
            {!state.testMode && state.miniGame !== false && <WhileYouWait />}
          </div>
        )}
        {puzzle && state && !q && !story && <SoloPuzzle puzzle={puzzle} turn={null} finished onPlace={placePiece} />}
      </main>
    </div>
    </SayProvider>
  );
}

/** Hand in at the end: "3 of 8 answered". */
function savedText(state: PlayState, t: T): string {
  return t("answeredOf", { n: String(state.saved?.length ?? 0), total: String(state.total) });
}

function skippedCount(state: PlayState): number {
  return state.total - (state.saved?.length ?? 0);
}

/**
 * Hand in at the end (gap 4): back, skip, and the review screen, with a numbered button per question (saved ones
 * marked) to jump straight to it. The question shown is marked as the current step.
 */
function HandInBar({ state, index, busy, onGo, t }: { state: PlayState; index: number; busy: boolean; onGo: (i: number | null) => void; t: T }) {
  const saved = new Set(state.saved ?? []);
  return (
    <nav className="hand-in-bar" aria-label={t("questionsNav")}>
      <div className="hand-in-steps">
        {Array.from({ length: state.total }, (_, i) => (
          <button key={i} type="button" className={"hand-in-step" + (saved.has(i) ? " saved" : "")} disabled={busy}
                  aria-current={i === index ? "step" : undefined} onClick={() => onGo(i)}
                  aria-label={t("stepLabel", { n: String(i + 1), saved: saved.has(i) ? t("stepAnswered") : t("stepNotAnswered") })}>
            {i + 1}
          </button>
        ))}
      </div>
      <div className="row hand-in-actions">
        <button type="button" className="btn btn-light btn-sm" disabled={busy || index === 0} onClick={() => onGo(index - 1)}>{t("back")}</button>
        <button type="button" className="btn btn-light btn-sm" disabled={busy} onClick={() => onGo(nextPlace(index, state.total))}>
          {saved.has(index) ? t("next") : t("skip")}
        </button>
        <span className="spacer" />
        <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => onGo(null)}>{t("reviewHandIn")}</button>
      </div>
      {state.draft && <p className="hand-in-note">{t("answerSaved")}</p>}
    </nav>
  );
}

/**
 * How many right so far: counted against the goal when the assignment has one ("3 of 5 right so far"), so the student
 * can see how close they are to finishing. The goal counts a question right at any try, as the server does.
 */
function rightSoFar(state: PlayState, t: T): string {
  const right = state.targetCorrect ? state.rightInTheEnd ?? state.correct : state.correct;
  return state.targetCorrect ? t("rightOfGoal", { n: String(right), goal: String(state.targetCorrect) }) : t("rightSoFar", { n: String(right) });
}

/**
 * What the game made of an answer (V64): "+12 water" when it earned some, or on K–2 what grew. Shown in words, never
 * only as a picture.
 */
function ArcadeVerdict({ feedback }: { feedback: Answered }) {
  const say = useSay();
  const turn = feedback.arcade;
  if (!turn) return null;
  const game = feedback.state.arcade?.game;
  if (turn.planted) return <div className="pub-fb-note"><Sprout className="inline-icon" aria-hidden="true" /> {plantedText(turn.planted, game, say)}</div>;
  if (turn.earned > 0) return <div className="pub-fb-note"><ResourceIcon game={game} /> +{waterLabel(turn.earned, game, say)}</div>;
  return null;
}

/** L2: per-standard results shown to the student after handing in a practice test. */
function TestResultsPanel({ results }: { results: TestResultsView }) {
  const say = useSay();
  const pct = results.total > 0 ? Math.round(results.correct * 100 / results.total) : 0;
  return (
    <div className="test-results-panel">
      <p className="test-results-total">
        {say.parts("{score} right — {pct}%", { score: <strong>{say("{n} of {total}", { n: results.correct, total: results.total })}</strong>, pct })}
      </p>
      {results.byStandard.length > 0 && (
        <table className="test-results-table" aria-label={say("Results by standard")}>
          <thead>
            <tr><th scope="col">{say("Standard")}</th><th scope="col">{say("Score")}</th><th scope="col">{say("Level")}</th></tr>
          </thead>
          <tbody>
            {results.byStandard.map((r) => {
              const { text, cls } = masteryLabel(r.level);
              const rowPct = r.total > 0 ? Math.round(r.correct * 100 / r.total) : 0;
              return (
                <tr key={r.code}>
                  <td><strong>{r.code}</strong></td>
                  <td>{r.correct}/{r.total} ({rowPct}%)</td>
                  <td><span className={"chip " + cls}>{say.known(text)}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** A worked solution (Wave 3), folded away until the student opens it: the steps, one per line. */
function Steps({ steps }: { steps: string }) {
  const say = useSay();
  return (
    <details className="card steps">
      <summary>{say("Show the steps")}</summary>
      <ol className="steps-list">
        {steps.split("\n").map((line) => line.trim()).filter(Boolean).map((line, i) => <li key={i}>{line}</li>)}
      </ol>
    </details>
  );
}

/** G1a: the row of power-up buttons above the question. Only the available unused ones show; the active one is highlighted. */
function PowerUpBar({ pup, hasChoices, busy, onActivate }: { pup: PowerUpState; hasChoices: boolean; busy: boolean; onActivate: (name: string) => void }) {
  const say = useSay();
  // A skill game has no wrong choices to take away.
  const visible = pup.available.filter((n: string) => !pup.used.includes(n) && (hasChoices || n !== "fifty_fifty"));
  if (visible.length === 0) return null;
  return (
    <div className="power-up-bar" role="group" aria-label={say("Power-ups")}>
      {visible.map((name: string) => {
        const m = POWER_UP_META[name];
        const isActive = pup.active === name;
        return (
          <button
            key={name}
            type="button"
            className={"power-up-btn" + (isActive ? " power-up-active" : "")}
            disabled={busy || (pup.active !== null && !isActive)}
            aria-pressed={isActive}
            title={m?.desc && say.known(m.desc)}
            onClick={() => !isActive && onActivate(name)}
          >
            {m ? say.known(m.label) : name}
          </button>
        );
      })}
    </div>
  );
}
