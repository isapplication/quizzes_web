import type { WordLanguage } from "./wordLists";
import { english, type Say } from "./say";

/** Language learning: a student's practice, as the Quiz API sends it (WordPractice, PracticeSession). */
export type Task = "MATCH" | "LISTEN" | "SPELL";
export type Result = "RIGHT" | "ALMOST" | "WRONG";
/** What this device can play now: nothing, the teacher's recordings, or also a voice of the language. */
export type Sound = "NONE" | "RECORDINGS" | "VOICE";

export interface MyWordList {
  wordListId: string;
  title: string;
  language: string;
  meaningLanguage: string;
  words: number;
  due: number;
  newWords: number;
  known: number;
  /** When the next word can be practised; null when none will come back. */
  readyAt: string | null;
}

export interface NewWord {
  wordId: string;
  word: string;
  meaning: string;
  audioUrl?: string;
  pictureUrl?: string;
}

/** One word to answer: only what is asked is here, never the answer. */
export interface Prompt {
  wordId: string;
  word?: string;
  meaning?: string;
  audioUrl?: string;
  pictureUrl?: string;
  tiles?: string[];
}

export interface Round {
  task: Task;
  prompts: Prompt[];
  meanings: string[];
}

export interface Practice {
  title: string;
  language: WordLanguage;
  meaningLanguage: string;
  tilesFirst: boolean;
  newWords: NewWord[];
  rounds: Round[];
}

export interface Marked {
  wordId: string;
  result: Result;
  word: string;
  meaning: string;
  counted: boolean;
}

/** One screen of a session. {@code turn}: 0 the first time, more when a missed word comes back. */
export type Step = { kind: "meet"; word: NewWord } | { kind: "round"; round: Round; turn: number };

/** A missed word comes back at most this often in one session; then it waits for tomorrow. */
export const MAX_RETURNS = 2;

export function stepsOf(practice: Practice): Step[] {
  return [
    ...practice.newWords.map((word): Step => ({ kind: "meet", word })),
    ...practice.rounds.map((round): Step => ({ kind: "round", round, turn: 0 })),
  ];
}

/** What each word is told as at the end: right only if no answer to it was a miss, whichever task it was. */
export function withAnswers(results: Map<string, Marked>, marked: Marked[]): Map<string, Marked> {
  const all = new Map(results);
  for (const m of marked) if ((all.get(m.wordId)?.result ?? "RIGHT") === "RIGHT") all.set(m.wordId, m);
  return all;
}

/** The steps with the words just missed asked once more at the end. */
export function withMissed(steps: Step[], step: Step, marked: Marked[]): Step[] {
  if (step.kind !== "round" || step.turn >= MAX_RETURNS) return steps;
  const missed = new Set(marked.filter((m) => m.result === "WRONG").map((m) => m.wordId));
  const prompts = step.round.prompts.filter((p) => missed.has(p.wordId));
  return prompts.length === 0 ? steps : [...steps, { kind: "round", round: { ...step.round, prompts }, turn: step.turn + 1 }];
}

/**
 * "I can't listen now": a word still to be heard is spelled from its meaning instead, so that a student who never listens
 * learns every word too. {@code silentRounds}: the same practice as the server makes it without sound. What it no longer
 * asks, such as a word already answered, is left out.
 */
export function withoutListening(steps: Step[], from: number, silentRounds: Round[]): Step[] {
  return steps.flatMap((step, i): Step[] => {
    if (i < from || step.kind !== "round" || !needsSound(step)) return [step];
    const { wordId } = step.round.prompts[0];
    const spelling = step.turn > 0 ? undefined : silentRounds.find((round) => round.task === "SPELL" && round.prompts[0].wordId === wordId);
    return spelling ? [{ kind: "round", round: spelling, turn: 0 }] : [];
  });
}

export function needsSound(step: Step): boolean {
  return step.kind === "round" && (step.round.task === "LISTEN" || step.round.prompts.some((p) => p.audioUrl));
}

/**
 * A voice of this very language, or none: an English voice reading Spanish would teach the wrong sound. One kept on the
 * device comes first, because some others send the word over the internet to be spoken.
 */
export function voiceFor<V extends { lang: string; localService?: boolean }>(voices: V[], language: string): V | null {
  const speaking = voices.filter((v) => v.lang.toLowerCase().split(/[-_]/)[0] === language);
  return speaking.find((v) => v.localService) ?? speaking[0] ?? null;
}

/** What a list says on its card: what is due comes first, then new words, then when words come back. */
export function listLine(list: MyWordList, say: Say = english, now = new Date()): string {
  if (list.due > 0) return say(list.due === 1 ? "{n} word to practise" : "{n} words to practise", { n: list.due });
  if (list.known === list.words) return say("You know every word in this list.");
  if (list.newWords === list.words) return say(list.words === 1 ? "{n} new word" : "{n} new words", { n: list.words });
  const back = list.readyAt ? say("You're up to date. Words come back {day}.", { day: dayWord(new Date(list.readyAt), now, say) }) : say("You're up to date.");
  return back;
}

/** "tomorrow", "in 3 days": in the reader's language, by calendar day. */
export function dayWord(day: Date, now: Date, say: Say = english): string {
  const midnight = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const days = Math.max(0, Math.round((midnight(day) - midnight(now)) / 86_400_000));
  return new Intl.RelativeTimeFormat(say.tag ?? "en", { numeric: "auto" }).format(days, "day");
}
