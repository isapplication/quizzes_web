"use client";

import { TriangleAlert } from "lucide-react";
import { useRef, useState } from "react";
import { MathText } from "@/components/MathText";
import { type CheckedRow, type PaperQuestion, pressChoice, toCheck } from "@/lib/paperSheets";
import { useSay } from "@/lib/say";
import type { RowDoubt, RowReading } from "@/lib/sheetScan";
import { letter } from "@/lib/worksheet";

const DOUBT: Record<RowDoubt, string> = {
  FAINT: "A faint, small or rubbed out mark. Look at the paper.",
  TWO_MARKS: "Two circles are filled in, and this question takes one answer.",
  HIDDEN: "This row is covered or too dark to see. Look at the paper.",
};

/**
 * The answers of one sheet beside their questions. The rows the camera was not sure of come first, and the sheet can only
 * be saved once the teacher has decided each of them. {@code onSave} is left out for the practice sheet.
 */
export function SheetCheck({ questions, readings, saving = false, onSave }: {
  questions: PaperQuestion[];
  readings: RowReading[];
  saving?: boolean;
  onSave?: (answers: number[][]) => void;
}) {
  const say = useSay();
  const [rows, setRows] = useState<CheckedRow[]>(() => toCheck(readings));
  const [reminded, setReminded] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const open = rows.filter((row) => !row.settled).length;
  const places = questions.map((_, i) => i);
  const doubtful = places.filter((i) => readings[i].doubt !== null);
  const clear = places.filter((i) => readings[i].doubt === null);

  function change(place: number, row: CheckedRow) {
    setRows((all) => all.map((old, i) => (i === place ? row : old)));
  }

  function save() {
    if (open > 0) {
      setReminded(true);
      form.current?.querySelector<HTMLElement>("[data-open] button")?.focus();
      return;
    }
    onSave?.(rows.map((row) => row.marked));
  }

  function rowItem(i: number) {
    const q = questions[i];
    const row = rows[i];
    const canStand = q.many || row.marked.length < 2;
    return (
      <li key={q.number} className={"sheet-row" + (row.settled ? "" : " is-open")} data-open={row.settled ? undefined : ""}>
        <p className="sheet-row-question"><strong>{q.number}.</strong>{" "}<MathText text={q.text} />
          {q.many && <>{" "}<span className="muted">{say("There can be more than one answer.")}</span></>}</p>
        {!row.settled && readings[i].doubt && (
          <p className="sheet-row-doubt"><span className="chip chip-warn"><TriangleAlert size={14} aria-hidden="true" />{say("Please check")}</span>{" "}
            {say.known(DOUBT[readings[i].doubt])}</p>
        )}
        <div role="group" aria-label={say("Answer to question {n}", { n: q.number })} className="sheet-row-choices">
          {q.choices.map((choice, c) => (
            <button key={c} type="button" aria-pressed={row.marked.includes(c)} className="sheet-choice" onClick={() => change(i, pressChoice(row, c, q.many))}>
              <span className="sheet-choice-letter">{letter(c)}</span>{choice && <span><MathText text={choice} /></span>}
            </button>
          ))}
          {!row.settled && (
            <button type="button" className="btn btn-light" onClick={() => change(i, { marked: canStand ? row.marked : [], settled: true })}>
              {canStand && row.marked.length > 0 ? say("Keep {letters}", { letters: row.marked.map(letter).join(", ") }) : say("No answer")}</button>
          )}
          {row.settled && row.marked.length === 0 && <span className="muted">{say("No answer")}</span>}
        </div>
      </li>
    );
  }

  return (
    <form ref={form} className="stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
      {doubtful.length > 0 && (
        <>
          <h3>{say("Please check")}</h3>
          <ul className="sheet-rows" role="list">{doubtful.map(rowItem)}</ul>
          {clear.length > 0 && <h3>{say("The other answers")}</h3>}
        </>
      )}
      {clear.length > 0 && <ul className="sheet-rows" role="list">{clear.map(rowItem)}</ul>}
      {reminded && open > 0 && (
        <p className="field-error" role="alert">{say("Decide the rows marked “Please check” first. Rows left: {n}.", { n: open })}</p>
      )}
      {onSave && <div><button type="submit" className="btn btn-primary" disabled={saving}>{saving ? say("Saving…") : say("Save the answers")}</button></div>}
    </form>
  );
}
