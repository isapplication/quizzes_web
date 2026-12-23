"use client";

import { createContext, type ReactNode, useContext, useMemo } from "react";
import type { Locale } from "./i18n";
import { PHRASES } from "./phrases";

export type Phrase = keyof typeof PHRASES;
type Vars = Record<string, string | number>;

/** Says a phrase in the reader's language: {@code say("Level {n}", { n: 3 })}. */
export interface Say {
  (phrase: Phrase, vars?: Vars): string;
  /** Words that came from the API: said in the reader's language when we know them, else as they came. */
  known(text: string): string;
  /** The language tag for dates and numbers; undefined in English, so the browser's own style is kept. */
  tag: string | undefined;
}

const PLACE: Partial<Record<Locale, number>> = { fr: 0, zh: 1, pt: 2, es: 3, ar: 4 };
const TAG: Partial<Record<Locale, string>> = { fr: "fr", zh: "zh-CN", pt: "pt-BR", es: "es", ar: "ar-u-nu-latn" };

/** Sentences the API fills in itself, so they are matched by shape. */
const FILLED: Phrase[] = [
  "A league needs at least {classes} classes of grade {grade} with {n} or more students each.",
  "This class has fewer than {n} students, so it is not in the league.",
];

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (whole, name: string) => (Object.hasOwn(vars, name) ? String(vars[name]) : whole)) : text;

export function sayIn(locale: Locale): Say {
  const place = PLACE[locale];
  const say = (phrase: Phrase, vars?: Vars) => fill(place === undefined ? phrase : PHRASES[phrase][place], vars);
  const known = (text: string) => {
    if (place === undefined) return text;
    if (Object.hasOwn(PHRASES, text)) return say(text as Phrase);
    for (const phrase of FILLED) {
      const m = new RegExp("^" + phrase.replace(/[.]/g, "\\.").replace(/\{(\w+)\}/g, "(?<$1>\\w+)") + "$").exec(text);
      if (m) return say(phrase, m.groups);
    }
    return text;
  };
  return Object.assign(say, { known, tag: TAG[locale] });
}

export const english: Say = sayIn("en");

const SayContext = createContext<Say>(english);

/** Everything inside speaks {@code locale}. Outside it (the staff pages that share these cards), they stay in English. */
export function SayProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const say = useMemo(() => sayIn(locale), [locale]);
  return <SayContext.Provider value={say}>{children}</SayContext.Provider>;
}

export const useSay = (): Say => useContext(SayContext);
