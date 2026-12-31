"use client";

import { createContext, Fragment, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import type { Locale } from "./i18n";
import { setPageTag } from "./pageTag";
import type { words as staffWords } from "./words/staff/fr";
import type { words as studentWords } from "./words/fr";

export type Phrase = keyof typeof studentWords | keyof typeof staffWords;
type Vars = Record<string, string | number>;

/** Says a phrase in the reader's language: {@code say("Level {n}", { n: 3 })}. */
export interface Say {
  (phrase: Phrase, vars?: Vars): string;
  /**
   * A whole sentence made elsewhere (by the API, or by a rule in {@code lib/}, which speaks English): said in the
   * reader's language when we know it, with the numbers and names in it kept; else as it came.
   */
  known(text: string): string;
  known(text: string | null | undefined): string | null | undefined;
  /** A sentence with elements in it: {@code say.parts("Press {key} to join.", { key: <kbd>Enter</kbd> })}. */
  parts(phrase: Phrase, vars: Record<string, ReactNode>): ReactNode;
  /** The language tag for dates and numbers; undefined in English, so the browser's own style is kept. */
  tag: string | undefined;
}

type Words = Record<string, string>;
/** One file per language, downloaded only when a reader picks it: a phone never carries the other four. */
const LOADERS: Partial<Record<Locale, () => Promise<{ words: Words }>>> = {
  fr: () => import("./words/fr"),
  zh: () => import("./words/zh"),
  pt: () => import("./words/pt"),
  es: () => import("./words/es"),
  ar: () => import("./words/ar"),
};
/** The words only staff meet, kept apart so that a student's phone never downloads them. */
const STAFF: typeof LOADERS = {
  fr: () => import("./words/staff/fr"),
  zh: () => import("./words/staff/zh"),
  pt: () => import("./words/staff/pt"),
  es: () => import("./words/staff/es"),
  ar: () => import("./words/staff/ar"),
};
const LOADED: Partial<Record<Locale, { words: Words; staff: boolean }>> = {};

/** Sentences filled in before they reach {@link Say.known}, so they are matched by shape: {@code {n}} is a number, any other gap is words. */
const FILLED: string[] = [
  // Picture reveal: a vote for a picture that is not in it, in the game server's words (PictureReveal.vote).
  "That picture is not in the vote. Pick one of the {n} pictures on your screen.",
  "A league needs at least {classes} classes of grade {grade} with {n} or more students each.",
  "This class has fewer than {n} students, so it is not in the league.",
  "Your last answer was wrong, so you sit this one out for a moment. You can answer in {n} second.",
  "Your last answer was wrong, so you sit this one out for a moment. You can answer in {n} seconds.",
  // Map teams: why a cell was not planted, in the game server's words (MapTeams.words).
  "There is no cell {n} on this board.",
  "Cell {n} is where {team} started, so it cannot be planted.",
  "{team} got to cell {n} first.",
  "You have lost nothing: you still have {n} tile.",
  "You have lost nothing: you still have {n} tiles.",
  "Cell {n} does not touch your team's land.",
  "Your next cell costs {n} tile and you have {m} tiles.",
  "Your next cell costs {n} tiles and you have {m} tile.",
  "Your next cell costs {n} tiles and you have {m} tiles.",
  "Each right answer earns {n}, so keep answering.",
  // Skill games: a work that is not complete, in the server's words (the rules of libs/scoring).
  "You can use up to {n} cards.",
  "You can pour up to {n} cups.",
  "Fill the row with {n} shapes, then try the code.",
];
let shapes: Shape[] | undefined;
interface Shape { phrase: string; names: string[]; test: RegExp; loose: RegExp }

/** Gaps that hold a count. In a phrase as short as "{rank} of {total}" they take numbers only, or any sentence with "of" in it would match. */
const COUNTS = /^(a2?|active|count|done|rank|total|window)$/;

function shapeOf(phrase: string): Shape {
  const names: string[] = [];
  const short = !phrase.includes("{name}") && phrase.replace(/\{\w+\}|[^A-Za-z]/g, "").length < 8;
  const pattern = phrase.replace(/[.*+?^$()|[\]\\]/g, "\\$&").replace(/\{(\w+)\}/g, (_, name: string) => {
    names.push(name);
    return /^[nm]$/.test(name) || (short && COUNTS.test(name)) ? "([-−\\d.,]+)" : "(GAP+?)";
  });
  // A gap holds no sentence end at first, so "The Decoy was {name}." is not taken for two sentences; a name like "A. Khan" is the second try.
  return { phrase, names, test: new RegExp("^" + pattern.replaceAll("GAP", "(?:(?![.!?] ).)") + "$"), loose: new RegExp("^" + pattern.replaceAll("GAP", ".") + "$") };
}

/** A phrase other screens fill in, with enough of its own words that nothing else is taken for it. */
const hasOwnWords = (phrase: string) => {
  const own = phrase.replace(/\{\w+\}/g, "").replace(/[^A-Za-z]/g, "").length;
  return /\{\w+\}/.test(phrase) && own >= (/\{(?![nm]\})/.test(phrase) ? 6 : 3);
};

const here = (locale: Locale, staff: boolean) => locale === "en" || (LOADED[locale] !== undefined && (LOADED[locale].staff || !staff));

/** Fetches a language's words; until they are here {@link sayIn} speaks English. English needs none. */
export async function loadWords(locale: Locale, staff = false): Promise<void> {
  if (here(locale, staff)) return;
  const [all, more, filled] = await Promise.all([LOADERS[locale]?.(), staff ? STAFF[locale]?.() : undefined, staff ? import("./words/staff/filled") : undefined]);
  if (!all) return;
  if (filled && !FILLED.includes(filled.FILLED[0])) { FILLED.push(...new Set([...filled.FILLED, ...Object.keys({ ...more?.words, ...all.words }).filter(hasOwnWords)])); shapes = undefined; }
  LOADED[locale] = { words: { ...all.words, ...more?.words }, staff };
}

const TAG: Partial<Record<Locale, string>> = { fr: "fr", zh: "zh-CN", pt: "pt-BR", es: "es", ar: "ar-u-nu-latn" };

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(vars, name) ? String(vars[name]) : whole)) : text;

export function sayIn(locale: Locale): Say {
  const words = LOADED[locale]?.words;
  const say = (phrase: Phrase, vars?: Vars) => fill(words?.[phrase] ?? phrase, vars);
  const heard = new Map<string, string>();
  const whole = (text: string, loose = false): string | undefined => {
    if (Object.hasOwn(words!, text)) return words![text];
    for (const shape of (shapes ??= FILLED.map(shapeOf))) {
      const { phrase, names } = shape;
      const m = (loose ? shape.loose : shape.test).exec(text);
      if (m) return fill(words![phrase] ?? phrase, Object.fromEntries(names.map((name, i) => [name, known(m[i + 1])])));
    }
    return undefined;
  };
  /** Several of our sentences put together, the longest run we know first; undefined when any of them is not ours. */
  const bySentence = (text: string): string | undefined => {
    const bits = text.split(/(?<=[.!?]) +/);
    const out: string[] = [];
    for (let i = 0; i < bits.length;) {
      let to = i === 0 ? bits.length - 1 : bits.length, said: string | undefined;
      while (to > i && (said = whole(bits.slice(i, to).join(" "))) === undefined) to--;
      if (said === undefined) return undefined;
      out.push(said);
      i = to;
    }
    return out.join(" ");
  };
  const known = ((text: string | null | undefined) => {
    if (!words || !text) return text;
    let said = heard.get(text);
    if (said === undefined) {
      said = whole(text)
        ?? (text.includes(" · ") ? text.split(" · ").map((bit) => known(bit)).join(" · ") : undefined)
        ?? bySentence(text) ?? whole(text, true) ?? text;
      if (heard.size > 2000) heard.clear();
      heard.set(text, said);
    }
    return said;
  }) as Say["known"];
  const parts = (phrase: Phrase, vars: Record<string, ReactNode>) => say(phrase).split(/(\{\w+\})/).map((bit, i) => {
    const name = /^\{(\w+)\}$/.exec(bit)?.[1];
    return <Fragment key={i}>{name !== undefined && Object.hasOwn(vars, name) ? vars[name] : bit}</Fragment>;
  });
  return Object.assign(say, { known, parts, tag: TAG[locale] });
}

export const english: Say = sayIn("en");

/** {@link Say} in a language, once its words are here; until then the one before it (English at first). */
export function useWords(locale: Locale, staff = false): Say {
  const [spoken, setSpoken] = useState<Locale>(here(locale, staff) ? locale : "en");
  useEffect(() => {
    let open = true;
    // Words that cannot be fetched (the network dropped) leave the page in the language it has.
    loadWords(locale, staff).then(() => { if (open) setSpoken(locale); }, () => {});
    return () => { open = false; };
  }, [locale, staff]);
  return useMemo(() => {
    const say = sayIn(spoken);
    setPageTag(say.tag);
    return say;
  }, [spoken]);
}

const SayContext = createContext<Say>(english);

/** Everything inside speaks {@code locale}; outside it, English. {@code staff}: with the words only staff pages need. */
export function SayProvider({ locale, staff, children }: { locale: Locale; staff?: boolean; children: ReactNode }) {
  const say = useWords(locale, staff);
  return <SayContext.Provider value={say}>{children}</SayContext.Provider>;
}

export const useSay = (): Say => useContext(SayContext);
