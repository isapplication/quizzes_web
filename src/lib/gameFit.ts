"use client";

import { useEffect, useState } from "react";
import { api } from "./api";
import { english, type Say } from "./say";
import type { LastChoices } from "./lastChoices";
import { blank, type EditorQuestion, type QType } from "./questionTypes";

/*
 * Which games and question types suit a grade and a course (grade-and-course-games-plan.md). The Quiz API holds the map
 * (game-fit.json) and the rule (libs/scoring/GameFit.java); this file only reads what it answers. Everything here is a
 * suggestion: no page takes a game or a question type away because of it.
 */

/** The subject area of a quiz that has none of the others. */
export const NO_SUBJECT = "Other";

/** The four groups of grades the map is written for. */
export type FitBand = "K-2" | "3-5" | "6-8" | "9-12";

export function fitBand(grade: number): FitBand {
  return grade <= 2 ? "K-2" : grade <= 5 ? "3-5" : grade <= 8 ? "6-8" : "9-12";
}

/** What a setup starts with for a band; the teacher's own last choice wins over it. */
export interface FitDefaults {
  /** The least time a new question gets. */
  questionSeconds: number;
  /** The same for a typed answer in Math, which may take several steps. */
  typedMathSeconds: number;
  teams: number;
  hideNames: boolean;
}

/** What the API suggests for one quiz; null or missing while suggestions are switched off. */
export interface GameSuggestions {
  /** The games to offer first, with one line that says why. */
  games: { game: string; why: string }[];
  /** The games that suit other grades better: they go last in the list. */
  lower: string[];
  /** False when the quiz has no course or subject, so only its grade was used. */
  byCourse: boolean;
  defaults: FitDefaults;
}

/** The part of the map every page may read. */
export interface GameFit {
  games: Record<string, { gradeMin: number; gradeMax: number }>;
  /** Best first, by band ("6-8") and then subject area; null while suggestions are switched off. */
  types: Record<FitBand, Record<string, QType[]>> | null;
  /** By band; null while suggestions are switched off. */
  defaults: Record<FitBand, FitDefaults> | null;
}

let asked: Promise<GameFit | null> | null = null;

/** The map, asked for once in each page load. A failed read is null, and the next page that wants it asks again. */
function readGameFit(): Promise<GameFit | null> {
  asked ??= api<GameFit>("/api/v1/game-fit").catch(() => {
    asked = null;
    return null;
  });
  return asked;
}

/** The map once it is here; null before that and when it can't be read, and then a page looks as it does without it. */
export function useGameFit(): GameFit | null {
  const [fit, setFit] = useState<GameFit | null>(null);
  useEffect(() => {
    let shown = true;
    void readGameFit().then((f) => { if (shown) setFit(f); });
    return () => { shown = false; };
  }, []);
  return fit;
}

/** "Best for grades 3 to 8". */
export function gradesText(from: number, to: number, say: Say = english): string {
  if (from === 0 && to === 12) return say("Good for every grade");
  if (from === 0) return say("Best for kindergarten to grade {to}", { to });
  return say("Best for grades {from} to {to}", { from, to });
}

/** The same ways to play, with the ones that suit other grades better at the end. Nothing is left out. */
export function inFitOrder<T extends { value: string }>(choices: readonly T[], lower: readonly string[]): T[] {
  return [...choices.filter((c) => !lower.includes(c.value)), ...choices.filter((c) => lower.includes(c.value))];
}

/**
 * A new question of this type with the time that suits the quiz: the teacher's own last choice for the type, else the longer
 * of the type's usual time and the band's. A slide has no clock.
 */
export function newQuestion(type: QType, quiz: { grade: number; subject: string }, fit: GameFit | null, last: LastChoices): EditorQuestion {
  const question = blank(type);
  const defaults = fit?.defaults?.[fitBand(quiz.grade)];
  if (!defaults || type === "SLIDE") return question;
  const suited = quiz.subject === "Math" && type === "TYPE_ANSWER" ? defaults.typedMathSeconds : defaults.questionSeconds;
  return { ...question, timeLimitSeconds: last.seconds?.[type] ?? Math.max(question.timeLimitSeconds, suited) };
}

const FIRST_TYPES = 4;

/** The question types to offer first for a quiz, best first; none while suggestions are off. A quiz with no subject goes by its grade. */
export function typesThatFit(quiz: { grade: number; subject: string }, fit: GameFit | null): QType[] {
  const byArea = fit?.types?.[fitBand(quiz.grade)];
  return (byArea?.[quiz.subject] ?? byArea?.[NO_SUBJECT] ?? []).slice(0, FIRST_TYPES);
}

/**
 * The types AI Studio ticks for a course: multiple choice and the first three of the course's own that it can draft. Null
 * without a subject, or while suggestions are off: the format's usual types stay ticked.
 */
export function draftTypes(quiz: { grade: number; subject: string }, allowed: readonly QType[], fit: GameFit | null): QType[] | null {
  const byArea = fit?.types?.[fitBand(quiz.grade)];
  if (!byArea?.[quiz.subject] || quiz.subject === NO_SUBJECT) return null;
  const courseOwn = byArea[quiz.subject].filter((t) => t !== "QUIZ" && allowed.includes(t)).slice(0, 3);
  return allowed.filter((t) => t === "QUIZ" || courseOwn.includes(t));
}
