"use client";

import { useEffect, useState } from "react";
import { api } from "./api";
import { english, type Say } from "./say";
import type { QType } from "./questionTypes";

/*
 * Which games and question types suit a grade and a course (grade-and-course-games-plan.md). The Quiz API holds the map
 * (game-fit.json) and the rule (libs/scoring/GameFit.java); this file only reads what it answers. Everything here is a
 * suggestion: no page takes a game or a question type away because of it.
 */

/** What the API suggests for one quiz; null or missing while suggestions are switched off. */
export interface GameSuggestions {
  /** The games to offer first, with one line that says why. */
  games: { game: string; why: string }[];
  /** The games that suit other grades better: they go last in the list. */
  lower: string[];
  /** False when the quiz has no course or subject, so only its grade was used. */
  byCourse: boolean;
}

/** The part of the map every page may read. */
export interface GameFit {
  games: Record<string, { gradeMin: number; gradeMax: number }>;
  /** Best first, by band ("6-8") and then subject area; null while suggestions are switched off. */
  types: Record<string, Record<string, QType[]>> | null;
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
