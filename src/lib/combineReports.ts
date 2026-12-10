/**
 * Gap 28: combine several assignments' results into one table: a row per student, a column per assignment, and the
 * average of the ones they did. Students are matched by name (the results do not carry an id), so two different students
 * with one name would be merged: the page says so.
 */
export interface AttemptLite {
  name: string;
  guest: boolean;
  score: number;
  correct: number;
  scored?: number;
  questions: number;
  finishedAt: string | null;
}

export interface ReportInput {
  title: string;
  attempts: AttemptLite[];
}

export interface CombinedRow {
  name: string;
  guest: boolean;
  /** Per input report: the percent right, or null when they did not do that one. */
  percents: (number | null)[];
  /** Whole-number average of the ones they did; null when none. */
  average: number | null;
  done: number;
}

/** Percent right of one attempt: of the questions that count; null when nothing counts. */
export function percentOf(a: AttemptLite): number | null {
  const of = a.scored ?? a.questions;
  return of > 0 ? Math.round((a.correct / of) * 100) : null;
}

export function combine(reports: ReportInput[]): CombinedRow[] {
  const rows = new Map<string, CombinedRow>();
  reports.forEach((r, col) => {
    for (const a of r.attempts) {
      const key = a.name.trim().toLowerCase();
      let row = rows.get(key);
      if (!row) {
        row = { name: a.name.trim(), guest: a.guest, percents: reports.map(() => null), average: null, done: 0 };
        rows.set(key, row);
      }
      const p = percentOf(a);
      // Their best try if they did one assignment twice.
      if (p !== null && (row.percents[col] === null || p > (row.percents[col] as number))) row.percents[col] = p;
      row.guest = row.guest && a.guest;
    }
  });
  for (const row of rows.values()) {
    const done = row.percents.filter((p): p is number => p !== null);
    row.done = done.length;
    row.average = done.length === 0 ? null : Math.round(done.reduce((s, p) => s + p, 0) / done.length);
  }
  return [...rows.values()].sort((x, y) => x.name.localeCompare(y.name));
}

/** The class average of each column, over the students who did it; null for a column nobody did. */
export function columnAverages(rows: CombinedRow[], columns: number): (number | null)[] {
  return Array.from({ length: columns }, (_, c) => {
    const ps = rows.map((r) => r.percents[c]).filter((p): p is number => p !== null);
    return ps.length === 0 ? null : Math.round(ps.reduce((s, p) => s + p, 0) / ps.length);
  });
}

function cell(v: string): string {
  // A cell that starts like a formula is quoted with a leading apostrophe, as the other exports do.
  const safe = /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
  return /[",\n\r]/.test(safe) ? '"' + safe.replace(/"/g, '""') + '"' : safe;
}

export function combinedCsv(titles: string[], rows: CombinedRow[]): string {
  const head = ["Student", ...titles, "Average", "Done"].map(cell).join(",");
  const body = rows.map((r) => [r.name, ...r.percents.map((p) => (p === null ? "" : String(p))),
    r.average === null ? "" : String(r.average), `${r.done} of ${titles.length}`].map(cell).join(","));
  return [head, ...body].join("\r\n") + "\r\n";
}
