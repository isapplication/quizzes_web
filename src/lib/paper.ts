/**
 * Gap 50, paper mode (the part that needs no camera): printed answer cards with the letters A to D round the edge, held up
 * with the chosen letter at the top, and the teacher's tally of what they saw. The tally is typed as "12 b" lines; this file
 * reads them and counts. Pure, so it is tested. Nothing is stored, and no student is named: a card is only a number.
 */
export const LETTERS = ["A", "B", "C", "D"] as const;
export type Letter = (typeof LETTERS)[number];

export const MAX_CARDS = 60;

export interface Tally {
  /** The last letter seen for each card number. */
  seen: Map<number, Letter>;
  /** Lines that could not be read, with the reason, so the teacher can fix them. */
  problems: string[];
}

/** Reads lines like "3 b", "12C" or "7, d". Blank lines are skipped; a card seen twice keeps its last letter. */
export function parseTally(text: string, cards: number): Tally {
  const seen = new Map<number, Letter>();
  const problems: string[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.trim();
    if (!line) return;
    const m = /^(\d{1,3})\s*[,.:-]?\s*([a-dA-D])$/.exec(line);
    if (!m) {
      problems.push(`Line ${i + 1} ("${line.slice(0, 20)}") is not a card number and a letter A to D, like 12 b.`);
      return;
    }
    const card = Number(m[1]);
    if (card < 1 || card > cards) {
      problems.push(`Line ${i + 1}: card ${card} is not in this set of ${cards}.`);
      return;
    }
    seen.set(card, m[2].toUpperCase() as Letter);
  });
  return { seen, problems };
}

export interface Summary {
  counts: Record<Letter, number>;
  answered: number;
  missing: number[];
  /** Whole percent of the answered cards that chose {@code correct}; null when none answered. */
  percentRight: number | null;
}

export function summarize(seen: Map<number, Letter>, cards: number, correct: Letter | null): Summary {
  const counts: Record<Letter, number> = { A: 0, B: 0, C: 0, D: 0 };
  seen.forEach((l) => { counts[l] += 1; });
  const answered = seen.size;
  const missing: number[] = [];
  for (let n = 1; n <= cards; n++) if (!seen.has(n)) missing.push(n);
  const percentRight = correct && answered > 0 ? Math.round((counts[correct] / answered) * 100) : null;
  return { counts, answered, missing, percentRight };
}

/** "9 of 24 cards chose B (38%)": the line the teacher reads out. */
export function summaryText(s: Summary, cards: number, correct: Letter | null): string {
  if (s.answered === 0) return "No cards counted yet.";
  const right = correct && s.percentRight !== null ? ` ${s.counts[correct]} chose ${correct}, the right answer (${s.percentRight}%).` : "";
  return `${s.answered} of ${cards} cards counted.${right}`;
}
