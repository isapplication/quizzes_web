/**
 * Gap 17: multi-part questions. A multi-part question is a run of consecutive questions that share one stem (the reading
 * passage of gap 11); each part is an ordinary question, answered and scored on its own. Nothing more is stored: the
 * run is found by comparing passages, so a quiz made before this still groups the same way.
 */
export interface StemLike {
  title?: string | null;
  text?: string | null;
}

/** Where a question sits in its run: {@code part} of {@code of}, both from 1; null for a question on its own. */
export interface PartPlace {
  part: number;
  of: number;
}

function same(a: StemLike, b: StemLike): boolean {
  return (a.title ?? "").trim() === (b.title ?? "").trim() && (a.text ?? "").trim() === (b.text ?? "").trim();
}

function has(s: StemLike | null | undefined): s is StemLike {
  return !!s && ((s.title ?? "").trim() !== "" || (s.text ?? "").trim() !== "");
}

/** For each question's stem in order, its place in a run of two or more questions with the same stem, else null. */
export function partsOf(stems: (StemLike | null | undefined)[]): (PartPlace | null)[] {
  const out: (PartPlace | null)[] = stems.map(() => null);
  let start = 0;
  while (start < stems.length) {
    const first = stems[start];
    let end = start + 1;
    if (has(first)) {
      while (end < stems.length && has(stems[end]) && same(first, stems[end] as StemLike)) end++;
    }
    if (end - start >= 2) {
      for (let i = start; i < end; i++) out[i] = { part: i - start + 1, of: end - start };
    }
    start = end;
  }
  return out;
}

/** "Part 2 of 3". */
export function partText(place: PartPlace): string {
  return "Part " + place.part + " of " + place.of;
}

/** Where a new part goes: right after the last question of the run the question at {@code index} belongs to. */
export function endOfRun(stems: (StemLike | null | undefined)[], index: number): number {
  const place = partsOf(stems)[index];
  return place ? index + (place.of - place.part) : index;
}
