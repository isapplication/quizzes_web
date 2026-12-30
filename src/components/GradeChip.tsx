"use client";

import "@/theme/game-fit.css";
import { gradesText, useGameFit } from "@/lib/gameFit";
import { useSay } from "@/lib/say";

/** The grades a way of playing suits best, from the fit map. {@code game}: its name on the server ("HOW_SURE", "MAP", "OASIS"). */
export function GradeChip({ game }: { game: string }) {
  const say = useSay();
  const grades = useGameFit()?.games[game];
  if (!grades) return null;
  return <span className="grade-chip">{gradesText(grades.gradeMin, grades.gradeMax, say)}</span>;
}
