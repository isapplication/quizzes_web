"use client";

import { Printer } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AnswerSheetPage } from "@/components/AnswerSheetPage";
import { AppFrame } from "@/components/AppFrame";
import { HowToPlay } from "@/components/HowToPlay";
import { PaperQuestions } from "@/components/PaperQuestions";
import { SheetCheck } from "@/components/SheetCheck";
import { SheetScanner } from "@/components/SheetScanner";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { PRACTICE_CODE, PRACTICE_ROWS, type SheetRow } from "@/lib/answerSheet";
import { api, ApiError } from "@/lib/api";
import { PAPER_SHEETS_HOW } from "@/lib/howToPlay";
import { type PaperQuestion, type PaperSheetsView, printedRows, questionsOn, type SavedSheet, strangeSheet, type StudentSheet } from "@/lib/paperSheets";
import { useSay } from "@/lib/say";
import type { RowReading } from "@/lib/sheetScan";

export default function PaperSheetsRoute() {
  return (
    <AppFrame>
      <PaperSheets />
    </AppFrame>
  );
}

type Printed = "SHEETS" | "QUESTIONS" | "PRACTICE";
const WHAT_TO_PRINT: [Printed, string][] = [
  ["SHEETS", "The answer sheets"],
  ["QUESTIONS", "The questions to hand out"],
  ["PRACTICE", "A practice sheet, to try the camera first"],
];
const LEFT_OUT = {
  TYPE: "it is not answered by choosing",
  SCREEN: "it needs a screen",
  NO_ROOM: "the sheet has room for 50 questions",
};
const DONE = { NO: "Not done yet", ONLINE: "Done online", PAPER: "Paper sheet saved" };

/** The sheet on the table: a student's, or the practice sheet ({@code student} null). {@code turn} starts each one afresh. */
interface OnTable { student: StudentSheet | null; readings: RowReading[]; turn: number }

/** Print an assignment's answer sheets, read the filled-in ones with the camera, check them and save them (PaperSheets.java). */
function PaperSheets() {
  const say = useSay();
  const { id } = useParams<{ id: string }>();
  const path = "/api/v1/assignments/" + id + "/paper-sheets";
  const [view, setView] = useState<PaperSheetsView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [onTable, setOnTable] = useState<OnTable | null>(null);
  const [strange, setStrange] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedSheet | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const turns = useRef(0);
  const checkHeading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(() => {
    api<PaperSheetsView>(path).then(setView)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the answer sheets."));
  }, [path]);
  useEffect(load, [load]);

  const turn = onTable?.turn;
  useEffect(() => { if (turn) checkHeading.current?.focus(); }, [turn]);

  if (error) return <ErrorState message={say.known(error)} />;
  if (!view) return <LoadingState label={say("Loading the answer sheets")} />;
  const sheets = view.sheets;

  const rowsOf = (code: string): SheetRow[] | null => {
    if (code === PRACTICE_CODE) return PRACTICE_ROWS;
    const sheet = sheets.find((s) => s.code === code);
    return sheet ? printedRows(questionsOn(sheet, view)) : null;
  };

  function take(student: StudentSheet | null, readings: RowReading[]) {
    turns.current += 1;
    setOnTable({ student, readings, turn: turns.current });
    setStrange(null);
    setProblem(null);
    setSaved(null);
  }

  function takeScanned(code: string, readings: RowReading[] | null) {
    if (readings) {
      take(sheets.find((s) => s.code === code) ?? null, readings);
    } else {
      setOnTable(null);
      setSaved(null);
      setStrange(strangeSheet(code, sheets));
    }
  }

  function typeIn(code: string) {
    const student = sheets.find((s) => s.code === code);
    if (student) take(student, student.rows.map(() => ({ marked: [], doubt: null })));
  }

  async function save(student: StudentSheet, answers: number[][], replace = false): Promise<void> {
    setSaving(true);
    setProblem(null);
    try {
      const result = await api<SavedSheet>(path, { method: "POST", body: { code: student.code, answers, replace } });
      setSaved(result);
      setOnTable(null);
      load();
    } catch (e) {
      if (!replace && e instanceof ApiError && e.code === "already_on_paper") {
        if (await confirm({ title: "Replace the saved sheet?", message: say.known(e.message), confirmLabel: "Replace it", danger: true })) {
          return await save(student, answers, true);
        }
      } else {
        setProblem(e instanceof ApiError ? e.message : "IS Quiz could not save the answers. Try again.");
      }
    } finally {
      setSaving(false);
    }
  }

  const practice: PaperQuestion[] = PRACTICE_ROWS.map((row) => ({ number: row.number, text: say("Practice row"), visual: null, many: row.many,
    choices: Array<string>(row.choices).fill(""), image: null, choiceImages: [], passage: null }));
  const student = onTable?.student ?? null;

  return (
    <div className="stack">
      <div className="no-print stack">
        <PageHeader crumbs={[{ href: "/teacher/assignments/" + id, label: "Results" }]} title={say("Paper answer sheets: {title}", { title: view.title })}
                    description={say("For students with little internet: print a sheet for each student, then scan the filled-in sheets. The answers land in the reports like any others.")} />
        <HowToPlay game="Paper answer sheets" how={PAPER_SHEETS_HOW} folded />
        {view.leftOut.length > 0 && (
          <section className="card stack">
            <h2>{say("Questions that are not on the sheet")}</h2>
            <p className="muted">{say("They don't count for a student who answers on paper.")}</p>
            <ul>{view.leftOut.map((q) => <li key={q.number}><strong>{q.number}.</strong> {q.text} <span className="muted">({say.known(LEFT_OUT[q.reason])})</span></li>)}</ul>
          </section>
        )}
      </div>
      {view.questions.length === 0 ? (
        <EmptyState title={say("This quiz can't be answered on paper")}>{say("None of its questions is answered by choosing. Use the printable worksheet of the quiz instead.")}</EmptyState>
      ) : sheets.length === 0 ? (
        <EmptyState title={say("This batch has no students yet")}>{say("Add students to {batch}, then print their sheets.", { batch: view.batch })}</EmptyState>
      ) : (
        <>
          <PrintSheets view={view} />
          <section className="card stack no-print" aria-labelledby="scan-sheets">
            <h2 id="scan-sheets">{say("Scan the filled-in sheets")}</h2>
            <p className="muted">{say("Put the sheet flat, in good light, with all four corner marks in view. The picture is read on this device: it is never sent or kept.")}</p>
            <SheetScanner rowsOf={rowsOf} onRead={takeScanned} />
            <FloatingSelect id="type-in-student" label={say("Or choose a student and type in the answers")} value={student?.code ?? ""} onChange={(e) => typeIn(e.target.value)}>
              <option value="">{say("Choose a student…")}</option>
              {sheets.map((s) => <option key={s.code} value={s.code}>{s.name} · {say.known(DONE[s.done])}</option>)}
            </FloatingSelect>
            <div role="status">
              {saved && <div className="alert alert-success">{say("Saved for {name}: {n} of {total} right. Scan the next sheet.", { name: saved.name, n: saved.correct, total: saved.questions })}</div>}
            </div>
            {strange && <div className="alert alert-danger" role="alert">{say.known(strange)}</div>}
          </section>
          {onTable && (
            <section className="card stack no-print" aria-labelledby="check-sheet">
              <h2 id="check-sheet" ref={checkHeading} tabIndex={-1}>{student ? say("Check the answers of {name}", { name: student.name }) : say("This is the practice sheet")}</h2>
              {!student && <p>{say("Compare these answers with your paper. Nothing is saved.")}</p>}
              {student?.done === "ONLINE" && <div className="alert alert-warning">{say("{name} has worked on this assignment online. That work is kept, so this sheet can't be saved.", { name: student.name })}</div>}
              {student?.done === "PAPER" && <div className="alert alert-warning">{say("A paper sheet of {name} is saved already. If you save this one, you are asked whether to replace it.", { name: student.name })}</div>}
              <SheetCheck key={onTable.turn} questions={student ? questionsOn(student, view) : practice} readings={onTable.readings} saving={saving}
                          onSave={student && student.done !== "ONLINE" ? (answers) => void save(student, answers) : undefined} />
              {problem && <div className="alert alert-danger" role="alert">{say.known(problem)}</div>}
            </section>
          )}
        </>
      )}
      {confirmDialog}
    </div>
  );
}

/** What to print and for whom, with the first page shown below; the other pages are drawn only while printing. */
function PrintSheets({ view }: { view: PaperSheetsView }) {
  const say = useSay();
  const [what, setWhat] = useState<Printed>("SHEETS");
  const [whose, setWhose] = useState("");
  const [printing, setPrinting] = useState(false);

  // Also when the teacher prints from the browser's own menu.
  useEffect(() => {
    const before = () => flushSync(() => setPrinting(true));
    const after = () => setPrinting(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  const notDone = view.sheets.filter((s) => s.done === "NO");
  const chosen = whose === "" ? view.sheets : whose === "NOT_DONE" ? notDone : view.sheets.filter((s) => s.code === whose);
  const pages = printing ? chosen : chosen.slice(0, 1);

  return (
    <>
      <section className="card stack no-print" aria-labelledby="print-sheets">
        <h2 id="print-sheets">{say("Print")}</h2>
        <fieldset className="worksheet-options">
          <legend className="reg-legend">{say("What to print")}</legend>
          {WHAT_TO_PRINT.map(([value, label]) => (
            <label key={value} className="check">
              <input type="radio" name="paper-what" value={value} checked={what === value} onChange={() => setWhat(value)} />
              <span>{say.known(label)}</span>
            </label>
          ))}
        </fieldset>
        {what === "SHEETS" && (
          <FloatingSelect id="paper-whose" label={say("For whom")} value={whose} onChange={(e) => setWhose(e.target.value)}>
            <option value="">{say("Every student of the batch ({n})", { n: view.sheets.length })}</option>
            {notDone.length > 0 && notDone.length < view.sheets.length && <option value="NOT_DONE">{say("Students who have not done it yet ({n})", { n: notDone.length })}</option>}
            {view.sheets.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
          </FloatingSelect>
        )}
        <div><button type="button" className="btn btn-primary" onClick={() => { flushSync(() => setPrinting(true)); window.print(); }}><Printer aria-hidden="true" />{say("Print")}</button></div>
        <p className="muted">{say("The first page is shown here. The right answers are never printed.")}</p>
      </section>
      <article className={"worksheet" + (what === "QUESTIONS" ? "" : " answer-sheets")} aria-label={say("What will be printed")}>
        {what === "SHEETS" && pages.map((s) => (
          <AnswerSheetPage key={s.code} code={s.code} name={s.name} batch={view.batch} title={view.title} rows={printedRows(questionsOn(s, view))} />
        ))}
        {what === "QUESTIONS" && <PaperQuestions title={view.title} batch={view.batch} questions={view.questions} />}
        {what === "PRACTICE" && <AnswerSheetPage code={PRACTICE_CODE} name={say("Practice sheet")} batch={say("Nothing on this sheet is saved.")} title="IS Quiz" rows={PRACTICE_ROWS} />}
      </article>
    </>
  );
}
