"use client";

import "@/theme/word-lists.css";
import { Check, CircleCheck, Delete, EarOff, TriangleAlert, X } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { HearButton, useVoice, WordSounds } from "@/components/words/WordSound";
import { ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import type { WordLanguage } from "@/lib/wordLists";
import {
  type Marked, needsSound, type NewWord, type Practice, type Prompt, type Round, type Sound, type Step, stepsOf, type Task, withAnswers, withMissed, withoutListening,
} from "@/lib/wordPractice";

export interface PracticeCalls {
  load: (sound: Sound) => Promise<Practice>;
  send: (task: Task, answers: { wordId: string; answer: string }[]) => Promise<Marked[]>;
}

/**
 * One session of a word list: new words are shown, then each word is matched, heard or spelled. The server marks every
 * answer; this only asks. A student's page and the teacher's "Try it yourself" are the same screens.
 */
export function WordPractice({ language, calls, tilesFirst, onLeave, onAgain }: {
  /** The language of the words, to find this device's voice before the session is made. */
  language: string;
  calls: PracticeCalls;
  /** The self-test chooses; for a student the server does. */
  tilesFirst?: boolean;
  onLeave: () => void;
  onAgain?: () => void;
}) {
  const say = useSay();
  const voice = useVoice(language);
  const [muted, setMuted] = useState(false);
  const [practice, setPractice] = useState<Practice | null>(null);
  const [steps, setSteps] = useState<Step[]>([]);
  const [at, setAt] = useState(0);
  /** The step whose answer has been marked, if it is the one showing. */
  const [markedStep, setMarkedStep] = useState(-1);
  const [changingToSilent, setChangingToSilent] = useState(false);
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState<Map<string, Marked>>(new Map());
  const [error, setError] = useState<string | null>(null);
  const [listGone, setListGone] = useState<string | null>(null);
  /** The first step not answered yet, for a reply that comes after the student has moved on. */
  const firstOpen = useRef(0);
  firstOpen.current = markedStep === at ? at + 1 : at;

  const load = useCallback(async () => {
    if (voice === undefined) return;
    setError(null);
    try {
      const made = await calls.load(voice ? "VOICE" : "RECORDINGS");
      setPractice(made);
      setSteps(stepsOf(made));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setListGone(e.message);
      else setError(e instanceof ApiError ? e.message : "IS Quiz could not start the practice. Check your connection and try again.");
    }
  }, [calls, voice]);
  useEffect(() => { void load(); }, [load]);

  if (listGone) {
    return (
      <section className="card stack wp-task" role="alert">
        <h2>{say("This list isn't here any more")}</h2>
        <p>{say.known(listGone)}</p>
        <div><button type="button" className="btn btn-primary" onClick={onLeave}>{say("Back to my lists")}</button></div>
      </section>
    );
  }
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!practice) return <LoadingState label={say("Getting your words ready")} />;

  const step = steps[at];
  if (!step) return <Finished results={[...results.values()]} onLeave={onLeave} onAgain={onAgain} />;

  async function stopListening() {
    setMuted(true);
    setChangingToSilent(true);
    // Without a connection the words to hear are left out, and wait for the next session.
    const silentRounds = await calls.load("NONE").then((silent) => silent.rounds, () => []);
    setSteps((all) => withoutListening(all, firstOpen.current, silentRounds));
    setChangingToSilent(false);
  }

  async function send(answers: { wordId: string; answer: string }[]) {
    if (step.kind !== "round") return null;
    setSending(true);
    try {
      const marked = await calls.send(step.round.task, answers);
      setMarkedStep(at);
      setResults((seen) => withAnswers(seen, marked));
      setSteps((all) => withMissed(all, step, marked));
      return marked;
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) {
        setListGone(e.message);
        return null;
      }
      throw e;
    } finally {
      setSending(false);
    }
  }

  const isBeingReplaced = changingToSilent && needsSound(step) && markedStep !== at;
  const listeningAhead = !muted && steps.some((s, i) => i >= at && needsSound(s));
  return (
    <WordSounds voice={voice ?? null} muted={muted}>
      <div className="wp">
        <div className="wp-top">
          <progress max={steps.length} value={at} aria-label={say("Your practice")} />
          <button type="button" className="btn btn-ghost" onClick={onLeave}>{say("Stop")}</button>
        </div>
        {isBeingReplaced ? <LoadingState label={say("Getting your words ready")} /> : step.kind === "meet"
          ? <Meet key={at} word={step.word} practice={practice} onNext={() => setAt(at + 1)} />
          : <Ask key={at} round={step.round} practice={practice} tilesFirst={tilesFirst ?? practice.tilesFirst} onSend={send} onNext={() => setAt(at + 1)} />}
        {listeningAhead && (
          <button type="button" className="btn btn-ghost wp-mute" disabled={sending} onClick={() => void stopListening()}><EarOff aria-hidden="true" />{say("I can't listen now")}</button>
        )}
      </div>
    </WordSounds>
  );
}

/** A word in its own language and direction, wherever it stands. */
function Foreign({ language, children }: { language: WordLanguage; children: string }) {
  return <bdi lang={language.code} dir={language.rightToLeft ? "rtl" : "ltr"}>{children}</bdi>;
}

function Meet({ word, practice, onNext }: { word: NewWord; practice: Practice; onNext: () => void }) {
  const say = useSay();
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => next.current?.focus(), []);
  return (
    <section className="card wp-task" aria-label={say("New word")}>
      <span className="chip">{say("New word")}</span>
      {/* The meaning is written right below, so the picture adds nothing for a screen reader. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {word.pictureUrl && <img className="wp-picture" src={word.pictureUrl} alt="" />}
      <h2 className="wp-word"><Foreign language={practice.language}>{word.word}</Foreign></h2>
      <p className="wp-meaning"><bdi lang={practice.meaningLanguage}>{word.meaning}</bdi></p>
      <HearButton audioUrl={word.audioUrl} word={word.word} atOnce />
      <button ref={next} type="button" className="btn btn-primary wp-go" onClick={onNext}>{say("Next")}</button>
    </section>
  );
}

function Ask({ round, practice, tilesFirst, onSend, onNext }: {
  round: Round; practice: Practice; tilesFirst: boolean;
  onSend: (answers: { wordId: string; answer: string }[]) => Promise<Marked[] | null>;
  onNext: () => void;
}) {
  const say = useSay();
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [marked, setMarked] = useState<Marked[] | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const next = useRef<HTMLButtonElement>(null);
  const task = useRef<HTMLElement>(null);
  const ready = round.prompts.every((p) => (answers[p.wordId] ?? "").trim() !== "");

  // A new task takes the focus the last one's "Next" had, unless its answer box already did.
  useEffect(() => { if (!task.current?.contains(document.activeElement)) task.current?.querySelector("h2")?.focus(); }, []);
  useEffect(() => { if (marked) next.current?.focus(); }, [marked]);

  const check = useCallback(async () => {
    if (!ready || sending || marked) return;
    setSending(true);
    setError(null);
    try {
      setMarked(await onSend(round.prompts.map((p) => ({ wordId: p.wordId, answer: answers[p.wordId] }))));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Your answer was not sent. Check your connection, then try again.");
    } finally {
      setSending(false);
    }
  }, [ready, sending, marked, onSend, round, answers]);

  return (
    <section ref={task} className="card wp-task">
      <form className="wp-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void check(); }}>
        {round.task === "SPELL"
          ? <Spell prompt={round.prompts[0]} practice={practice} tilesFirst={tilesFirst} locked={sending || marked !== null}
                   answer={answers[round.prompts[0].wordId] ?? ""} onAnswer={(answer) => setAnswers({ [round.prompts[0].wordId]: answer })} />
          : <Pair round={round} practice={practice} answers={answers} marked={marked} locked={sending || marked !== null} onAnswers={setAnswers} onEnter={check} />}
        {/* Always in the page: a screen reader reads out only what changes in a region it already knows. */}
        <div role="status" className={marked ? "wp-marked" : "sr-only"}>
          {marked && <Results marked={marked} answers={answers} round={round} practice={practice} />}
        </div>
        {error && <p className="alert alert-danger" role="alert">{say.known(error)}</p>}
        {marked
          ? <button ref={next} type="button" className="btn btn-primary wp-go" onClick={onNext}>{say("Next")}</button>
          : <button type="submit" className="btn btn-primary wp-go" disabled={!ready || sending}>{sending ? say("Checking…") : error ? say("Try again") : say("Check")}</button>}
      </form>
    </section>
  );
}

/** Words on one side, meanings on the other: pick a word, then its meaning. With one word to hear, only meanings are picked. */
function Pair({ round, practice, answers, marked, locked, onAnswers, onEnter }: {
  round: Round; practice: Practice; answers: Record<string, string>; marked: Marked[] | null; locked: boolean;
  onAnswers: (answers: Record<string, string>) => void; onEnter: () => void;
}) {
  const say = useSay();
  const [chosen, setChosen] = useState(0);
  const { prompts, meanings } = round;
  const hearing = round.task === "LISTEN";

  const choose = useCallback((meaning: string) => {
    if (locked) return;
    const now = { ...answers, [prompts[chosen].wordId]: meaning };
    onAnswers(now);
    const nextOpen = prompts.findIndex((p) => !now[p.wordId]);
    if (nextOpen >= 0) setChosen(nextOpen);
  }, [locked, answers, prompts, chosen, onAnswers]);

  useEffect(() => {
    if (locked) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const meaning = /^[1-9]$/.test(e.key) ? meanings[Number(e.key) - 1] : undefined;
      if (meaning !== undefined) choose(meaning);
      // On a button, Enter presses that button.
      if (e.key === "Enter" && !(e.target instanceof Element && e.target.closest("button, a"))) onEnter();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locked, meanings, choose, onEnter]);

  const markOf = (wordId: string) => marked?.find((m) => m.wordId === wordId)?.result;
  return (
    <>
      <h2 tabIndex={-1}>{hearing ? say("What does it mean?") : say("Match each word with its meaning")}</h2>
      {!hearing && !locked && (
        <p className="sr-only" role="status">
          {say.parts("Choose the meaning of {word}.", { word: <Foreign language={practice.language}>{prompts[chosen].word ?? ""}</Foreign> })}
        </p>
      )}
      {hearing && <HearButton audioUrl={prompts[0].audioUrl} word={prompts[0].word} big atOnce />}
      <div className={hearing ? "wp-choices" : "wp-pairs"}>
        {!hearing && (
          <ul aria-label={say("Words")}>
            {prompts.map((p, i) => (
              <li key={p.wordId}>
                <button type="button" className="wp-card" aria-pressed={i === chosen && !locked} aria-disabled={locked || undefined} data-result={markOf(p.wordId)}
                        onClick={() => { if (!locked) setChosen(i); }}>
                  <Foreign language={practice.language}>{p.word ?? ""}</Foreign>
                  {answers[p.wordId] && <span className="wp-paired"><span className="sr-only">{say("paired with")} </span><bdi lang={practice.meaningLanguage}>{answers[p.wordId]}</bdi></span>}
                </button>
              </li>
            ))}
          </ul>
        )}
        <ol aria-label={say("Meanings")}>
          {meanings.map((meaning, i) => (
            <li key={meaning}>
              <button type="button" className="wp-card" aria-disabled={locked || undefined} aria-pressed={answers[prompts[chosen].wordId] === meaning}
                      data-used={Object.values(answers).includes(meaning) || undefined} onClick={() => choose(meaning)}>
                <kbd aria-hidden="true">{i + 1}</kbd><bdi lang={practice.meaningLanguage}>{meaning}</bdi>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

function Spell({ prompt, practice, tilesFirst, answer, locked, onAnswer }: {
  prompt: Prompt; practice: Practice; tilesFirst: boolean; answer: string; locked: boolean; onAnswer: (answer: string) => void;
}) {
  const say = useSay();
  const [withTiles, setWithTiles] = useState(tilesFirst);
  /** Which tiles are used, in the order they were tapped. */
  const [used, setUsed] = useState<number[]>([]);
  const box = useRef<HTMLInputElement>(null);
  const { language } = practice;
  const tiles = prompt.tiles ?? [];
  const direction = language.rightToLeft ? "rtl" : "ltr";

  useEffect(() => { if (!withTiles) box.current?.focus(); }, [withTiles]);

  function takeTiles(places: number[]) {
    setUsed(places);
    onAnswer(places.map((place) => tiles[place]).join(""));
  }

  function insertLetter(letter: string) {
    const input = box.current;
    const from = input?.selectionStart ?? answer.length;
    onAnswer(answer.slice(0, from) + letter + answer.slice(input?.selectionEnd ?? from));
    requestAnimationFrame(() => { input?.focus(); input?.setSelectionRange(from + letter.length, from + letter.length); });
  }

  return (
    <>
      <h2 tabIndex={-1}>{prompt.meaning ? say("Spell the word that means") : say("Listen, then spell the word")}</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {prompt.pictureUrl && <img className="wp-picture" src={prompt.pictureUrl} alt="" />}
      {prompt.meaning && <p className="wp-meaning"><bdi lang={practice.meaningLanguage}>{prompt.meaning}</bdi></p>}
      {prompt.audioUrl && <HearButton audioUrl={prompt.audioUrl} big atOnce />}
      {withTiles ? (
        <>
          <output className="wp-spelled" lang={language.code} dir={direction} aria-label={say("Your spelling")}>{answer || "\u00a0"}</output>
          <div className="wp-tiles" lang={language.code} dir={direction} role="group" aria-label={say("Letters")}>
            {tiles.map((letter, place) => (
              <button key={place} type="button" className="wp-tile" disabled={locked || used.includes(place)} onClick={() => takeTiles([...used, place])}>
                {letter === " " ? <><span aria-hidden="true">␣</span><span className="sr-only">{say("space")}</span></> : letter}
              </button>
            ))}
            <button type="button" className="wp-tile is-back" disabled={locked || used.length === 0} aria-label={say("Take back the last letter")}
                    onClick={() => takeTiles(used.slice(0, -1))}><Delete aria-hidden="true" /></button>
          </div>
        </>
      ) : (
        <>
          <input ref={box} className="wp-box" type="text" lang={language.code} dir={direction} value={answer} readOnly={locked} aria-label={say("Your spelling")}
                 maxLength={120} autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="done"
                 onChange={(e) => onAnswer(e.target.value)} />
          {language.extraLetters.length > 0 && (
            <div className="wp-tiles is-small" lang={language.code} dir={direction} role="group" aria-label={say("Letters your keyboard may not have")}>
              {language.extraLetters.map((letter) => (
                <button key={letter} type="button" className="wp-tile" disabled={locked} onClick={() => insertLetter(letter)}>{letter}</button>
              ))}
            </div>
          )}
        </>
      )}
      {tiles.length > 0 && !locked && (
        <button type="button" className="btn btn-ghost" onClick={() => { takeTiles([]); setWithTiles(!withTiles); }}>
          {withTiles ? say("Type it instead") : say("Use letter tiles")}
        </button>
      )}
    </>
  );
}

const RESULT_ICON = { RIGHT: CircleCheck, ALMOST: TriangleAlert, WRONG: X };

/** Right and wrong are told by words and a sign, not by colour alone. */
function Results({ marked, answers, round, practice }: { marked: Marked[]; answers: Record<string, string>; round: Round; practice: Practice }) {
  const say = useSay();
  const label = { RIGHT: say("Right"), ALMOST: say("Almost"), WRONG: say("Not yet") };
  return (
    <ul className="wp-results">
      {marked.map((m) => {
        const Icon = RESULT_ICON[m.result];
        return (
          <li key={m.wordId} data-result={m.result}>
            <Icon aria-hidden="true" />
            <div>
              <strong>{label[m.result]}: </strong>
              <Foreign language={practice.language}>{m.word}</Foreign> = <bdi lang={practice.meaningLanguage}>{m.meaning}</bdi>
              {m.result === "ALMOST" && <p>{say("Look at the accents and small marks. It comes back tomorrow.")}</p>}
              {m.result !== "RIGHT" && round.task === "SPELL" && <p>{say("You wrote:")} <Foreign language={practice.language}>{answers[m.wordId]}</Foreign></p>}
            </div>
            <HearButton audioUrl={round.prompts.find((p) => p.wordId === m.wordId)?.audioUrl} word={m.word} />
          </li>
        );
      })}
    </ul>
  );
}

function Finished({ results, onLeave, onAgain }: { results: Marked[]; onLeave: () => void; onAgain?: () => void }) {
  const say = useSay();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const right = results.filter((m) => m.result === "RIGHT").length;
  const again = results.filter((m) => m.result !== "RIGHT");
  return (
    <section className="card wp-task">
      <span className="wp-done" aria-hidden="true"><Check /></span>
      <h2 ref={heading} tabIndex={-1}>{results.length > 0 ? say("Well practised!") : say("You're up to date.")}</h2>
      {results.length > 0 && <p>{say("{n} of {m} words right the first time.", { n: right, m: results.length })}</p>}
      {again.length > 0 && (
        <>
          <p>{say("These come back tomorrow:")}</p>
          <ul className="wp-again">{again.map((m) => <li key={m.wordId}><bdi>{m.word}</bdi> = <bdi>{m.meaning}</bdi></li>)}</ul>
        </>
      )}
      <div className="row wp-end">
        {onAgain && <button type="button" className="btn btn-light" onClick={onAgain}>{say("Practise more")}</button>}
        <button type="button" className="btn btn-primary" onClick={onLeave}>{say("Done")}</button>
      </div>
    </section>
  );
}
