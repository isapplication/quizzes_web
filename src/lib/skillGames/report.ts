import type { ReportQuestion } from "@/components/QuestionResult";
import type { SkillGameName } from "./round";

/** One student's skill games in a report. percent: of the whole quiz, the same share the school's gradebook gets. */
export interface SkillResults {
  percent: number;
  rounds: { number: number; game: SkillGameName; marks: number; tries: number; solved: boolean }[];
}

/** The game that the fewest solved, when it was fewer than half of those who played it; else null. */
export function hardestGame(questions: ReportQuestion[]): { number: number; game: SkillGameName; solved: number; answered: number } | null {
  const played = questions.filter((q) => q.type === "SKILL_GAME" && q.key?.game && q.answered > 0)
    .map((q) => ({ number: q.number, game: q.key!.game!, solved: q.stats?.solved ?? 0, answered: q.answered }));
  const hardest = played.sort((a, b) => a.solved / a.answered - b.solved / b.answered)[0];
  return hardest && hardest.solved * 2 < hardest.answered ? hardest : null;
}
