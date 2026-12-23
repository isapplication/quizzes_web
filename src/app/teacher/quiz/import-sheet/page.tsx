"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { SUBJECTS } from "@/lib/content";
import type { MyCourses } from "@/lib/courses";
import { useMe } from "@/lib/me";
import { GRADES } from "@/lib/school";
import {
  SHEET, SHEET_TYPE_LABEL, SheetResult, SheetRow, checkSheet, downloadSheetTemplate, importSheet, sheetProblem,
} from "@/lib/sheetImport";
import { useSay } from "@/lib/say";
import { Check, Download, FileSpreadsheet } from "lucide-react";

export default function ImportSheetPage() {
  return (
    <AppFrame>
      <ImportSheet />
    </AppFrame>
  );
}

/**
 * "Import questions": a teacher fills the template (or brings a Kahoot spreadsheet as it is), checks the file, sees
 * every row as IS Quiz understood it with the exact problem of each row that cannot come across, and imports the good
 * rows as an unpublished draft that opens in the editor. Nothing is saved by the check.
 */
function ImportSheet() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<SheetResult | null>(null);
  const [title, setTitle] = useState("");
  const [grade, setGrade] = useState<number>(me.teachGrades?.[0] ?? me.grade ?? me.school.grades[0] ?? 5);
  const [courseId, setCourseId] = useState("");
  const [subject, setSubject] = useState<string>("Other");
  const [busy, setBusy] = useState<"check" | "import" | "template" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const [mine, setMine] = useState<MyCourses | null>(null);

  useEffect(() => {
    api<MyCourses>("/api/v1/courses/mine").then(setMine).catch(() => setMine(null));
  }, []);

  const courses = mine?.grades.find((x) => x.grade === grade)?.courses.filter((c) => c.chosen) ?? [];

  function pickGrade(g: number) {
    setGrade(g);
    setCourseId("");
    setSubject("Other");
  }

  function pickCourse(id: string) {
    setCourseId(id);
    const c = courses.find((x) => x.courseId === id);
    setSubject(c?.subjectArea ?? "Other");
  }

  // The check's answer appears below the form: take the keyboard and screen reader to it.
  useEffect(() => {
    if (result) resultHeading.current?.focus();
  }, [result]);

  function choose(chosen: File | undefined | null) {
    setError(null);
    setResult(null);
    if (!chosen) {
      setFile(null);
      return;
    }
    const problem = sheetProblem(chosen);
    setFile(problem ? null : chosen);
    setError(problem);
  }

  function failed(e: unknown, fallback: string) {
    setError(e instanceof ApiError ? e.message : fallback);
    setBusy(null);
  }

  async function template() {
    setBusy("template");
    setError(null);
    try {
      await downloadSheetTemplate();
      setBusy(null);
    } catch (e) {
      failed(e, "IS Quiz could not download the template. Check your internet connection and try again.");
    }
  }

  async function check() {
    if (!file) {
      setError("Choose your spreadsheet (.xlsx or .csv) first.");
      return;
    }
    setBusy("check");
    setError(null);
    try {
      const r = await checkSheet(file);
      setResult(r);
      setTitle(r.title);
      setBusy(null);
    } catch (e) {
      failed(e, "IS Quiz could not read that file. Check your internet connection and try again.");
    }
  }

  async function send() {
    if (!file || !result) return;
    if (!title.trim()) {
      setError("Give the quiz a title.");
      return;
    }
    setBusy("import");
    setError(null);
    try {
      const made = await importSheet(file, title.trim(), subject, grade);
      router.push("/teacher/quiz/" + made.quizId + "/edit");
    } catch (e) {
      failed(e, "IS Quiz could not import the questions. Check your internet connection and try again.");
    }
  }

  return (
    <div className="stack">
      <PageHeader crumbs={[{ href: "/home", label: "Home" }]} title={say("Import questions")}
                  description={say("Bring questions you already have in Excel or Google Sheets. You check every row before anything is saved.")} />

      <div className="sheet-steps">
        <section className="card stack" aria-labelledby="sheet-template-title">
          <h2 id="sheet-template-title" className="sheet-step-title"><span className="setup-num" aria-hidden="true">1</span>{say("Fill in the template")}</h2>
          <p className="muted" style={{ margin: 0 }}>{say("The template has the headings, how to write each column, and four example questions. A spreadsheet made for Kahoot works as it is.")}</p>
          <dl className="sheet-rules">
            <div><dt>{say("Question")}</dt><dd>{say("Up to 120 characters")}</dd></div>
            <div><dt>{say("Answer 1 to 4")}</dt><dd>{say("At least two, up to 75 characters each")}</dd></div>
            <div><dt>{say("Time limit")}</dt><dd>{say("5, 10, 20, 30, 45, 60, 90 or 120 seconds; empty means 20")}</dd></div>
            <div><dt>{say("Correct answer(s)")}</dt><dd>{say("The answer's number, 1 to 4; several as 1,3")}</dd></div>
            <div><dt>{say("Type (optional)")}</dt><dd>{say("Empty for a quiz question, or True/false, or Type answer")}</dd></div>
          </dl>
          <div>
            <button className="btn btn-light" type="button" onClick={template} disabled={busy === "template"}>
              <Download aria-hidden="true" />{busy === "template" ? say("Downloading…") : say("Download template (.xlsx)")}
            </button>
          </div>
        </section>

        <form className="card stack" aria-labelledby="sheet-file-title" onSubmit={(e) => { e.preventDefault(); void check(); }}>
          <h2 id="sheet-file-title" className="sheet-step-title"><span className="setup-num" aria-hidden="true">2</span>{say("Upload and check")}</h2>
          <div className="field">
            <span className="label" id="sheet-file-label">{say("Spreadsheet file")}</span>
            <label className={file ? "file-drop chosen" : "file-drop"}>
              <FileSpreadsheet aria-hidden="true" />
              <span className="file-drop-text">{file ? file.name : say("Choose an .xlsx or .csv file")}</span>
              <span className="file-drop-sub">{file ? say("Choose another file") : say("or drop it here")}</span>
              <input id="sheet-file" type="file" name="file" accept={SHEET.accept} aria-labelledby="sheet-file-label"
                     aria-describedby="sheet-file-hint" onChange={(e) => choose(e.target.files?.[0])} />
            </label>
            <p id="sheet-file-hint" className="hint">{say("Up to 2 MB and {maxQuestions} questions. Words only: pictures are added in the editor.", { maxQuestions: SHEET.maxQuestions })}</p>
          </div>
          {error && !result && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
          <div>
            <button className="btn btn-primary" type="submit" disabled={busy === "check"}>
              {busy === "check" ? say("Checking…") : result ? say("Check again") : say("Check my file")}
            </button>
          </div>
        </form>
      </div>

      {result && (
        <section className="card stack" aria-labelledby="sheet-result-title">
          <h2 id="sheet-result-title" ref={resultHeading} tabIndex={-1} className="sheet-step-title">
            <span className="setup-num" aria-hidden="true">3</span>{say("Review and import")}</h2>
          <div className="sheet-totals" role="status">
            <div className="sheet-total ok"><strong>{result.good}</strong><span>{say("ready to import")}</span></div>
            <div className={result.bad > 0 ? "sheet-total bad" : "sheet-total"}><strong>{result.bad}</strong><span>{say("need fixing")}</span></div>
            <div className="sheet-total"><strong>{result.rows.length}</strong><span>{say("rows read")}</span></div>
          </div>
          {result.notice && <div className="alert alert-warning">{say.known(result.notice)}</div>}
          {result.bad > 0 && (
            <p className="muted" style={{ margin: 0 }}>
              {result.good > 0
                ? say("Rows that need fixing are left out. Fix them in your spreadsheet and check again, or import the ready rows now and add the rest in the editor.")
                : say("No row can be imported yet. Fix the problem shown on each row in your spreadsheet, then choose the file and check again.")}
            </p>
          )}
          <div className="table-scroll">
            <table className="sheet-table">
              <caption className="sr-only">{say("Every row of your file as IS Quiz read it")}</caption>
              <thead>
                <tr>
                  <th scope="col">{say("Row")}</th><th scope="col">{say("Question")}</th><th scope="col">{say("Answers")}</th>
                  <th scope="col">{say("Time")}</th><th scope="col">{say("Result")}</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r) => <RowView key={r.row} row={r} />)}
              </tbody>
            </table>
          </div>

          {result.good > 0 && (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); void send(); }}>
              <FloatingInput id="sheet-title" label={say("Quiz title")} type="text" required maxLength={120} value={title}
                             onChange={(e) => setTitle(e.target.value)} />
              <FloatingSelect id="sheet-grade" label={say("Grade")} value={grade} onChange={(e) => pickGrade(Number(e.target.value))}>
                {GRADES.map((g) => <option key={g} value={g}>{g === 0 ? say("Kindergarten") : say("Grade {g}", { g })}</option>)}
              </FloatingSelect>
              {courses.length > 0 ? (
                <FloatingSelect id="sheet-course" label={say("Course")} value={courseId} onChange={(e) => pickCourse(e.target.value)}>
                  <option value="">{say("Choose a course")}</option>
                  {courses.map((c) => <option key={c.courseId} value={c.courseId}>{c.name}</option>)}
                </FloatingSelect>
              ) : (
                <FloatingSelect id="sheet-subject" label={say("Subject")} value={subject} onChange={(e) => setSubject(e.target.value)}>
                  {SUBJECTS.map((s) => <option key={s} value={s}>{say.known(s)}</option>)}
                </FloatingSelect>
              )}
              {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
              <div className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <button className="btn btn-primary" type="submit" disabled={busy === "import"}>
                  {busy === "import" ? say("Importing…")
                    : say(result.good === 1 ? "Import {n} question and open the editor" : "Import {n} questions and open the editor", { n: result.good })}
                </button>
                <span className="muted">{say("Saved as a draft. Nothing is published until you publish it.")}</span>
              </div>
            </form>
          )}
        </section>
      )}
    </div>
  );
}

function RowView({ row }: { row: SheetRow }) {
  const say = useSay();
  const good = row.problems.length === 0;
  const typeAnswer = row.type === "TYPE_ANSWER";
  return (
    <tr className={good ? undefined : "sheet-bad"}>
      <th scope="row">{row.row}</th>
      <td>
        <div className="sheet-q">{row.text || <span className="muted">{say("(empty)")}</span>}</div>
        <span className="sheet-tag">{say.known(SHEET_TYPE_LABEL[row.type])}</span>
      </td>
      <td>
        <ul className="sheet-answers" role="list">
          {row.answers.map((a, i) => {
            const right = typeAnswer || row.correct.includes(i);
            return (
              <li key={i} className={right ? "right" : undefined}>
                {right && <Check aria-hidden="true" />}
                {a}
                {right && <span className="sr-only">{typeAnswer ? " " + say("(accepted answer)") : " " + say("(correct answer)")}</span>}
              </li>
            );
          })}
        </ul>
      </td>
      <td className="sheet-time">{row.timeLimitSeconds} s</td>
      <td>
        <span className={good ? "sheet-status ok" : "sheet-status bad"}>{good ? say("Ready") : say("Needs fixing")}</span>
        {[...row.problems, ...row.notes].map((p) => <p key={p} className={good ? "sheet-note" : "sheet-problem"}>{say.known(p)}</p>)}
      </td>
    </tr>
  );
}
