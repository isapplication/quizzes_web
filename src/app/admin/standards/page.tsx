"use client";

import { useEffect, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { FileSpreadsheet } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { pageTag } from "@/lib/pageTag";
import { SET_TEMPLATE, SetImportResult, SetSummary } from "@/lib/standardSets";

export default function StandardsRoute() {
  return (
    <AppFrame>
      <Standards />
    </AppFrame>
  );
}

/**
 * The school's standard sets (differentiators-wave1-plan.md, F6): the built-in sets everyone can use, and the school's
 * own sets from a CSV file (check, then save; replace or delete later). Teachers see the texts beside the codes in the
 * mastery grid and pick codes from these sets when they tag questions.
 */
function Standards() {
  const say = useSay();
  const me = useMe();
  const [sets, setSets] = useState<SetSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [replacing, setReplacing] = useState<SetSummary | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  function load() {
    api<SetSummary[]>("/api/v1/standard-sets").then(setSets)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the standard sets."));
  }
  useEffect(load, []);

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">{say("Standard sets are for your school's Quiz admins.")}</div>;
  }

  async function remove(s: SetSummary) {
    if (!(await confirm({
      title: `Delete ${s.name}?`,
      message: "Its texts leave the mastery grid and the suggestions. Questions keep their codes, and reports by code still work.",
      confirmLabel: "Delete set",
      danger: true,
    }))) return;
    try {
      await api(`/api/v1/admin/standard-sets/${s.setId}`, { method: "DELETE" });
      toast(say("{name} was deleted.", { name: s.name }));
      if (replacing?.setId === s.setId) setReplacing(null);
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not delete this set. Try again.");
    }
  }

  const own = sets?.filter((s) => s.own) ?? [];
  const builtIn = sets?.filter((s) => !s.own) ?? [];
  return (
    <div className="stack">
      <PageHeader title={say("Standards")}
                  description={say("The standards your school teaches to. Their texts show beside the codes in mastery reports, and teachers pick from them when they tag questions.")} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {!sets && !error && <LoadingState rows={3} label={say("Loading standard sets")} />}
      {sets && (
        <section className="card stack" aria-labelledby="own-sets">
          <h2 id="own-sets">{say("Your school's sets")}</h2>
          {own.length === 0 ? (
            <EmptyState title={say("No sets of your own yet")}>{say("Import your curriculum's standards from a CSV file below.")}</EmptyState>
          ) : (
            <SetTable sets={own} caption={say("Your school's standard sets")} actions={(s) => (
              <div className="adm-row-actions">
                <button type="button" className="btn btn-light btn-sm" onClick={() => setReplacing(s)}>{say("Replace")}<span className="sr-only"> {s.name}</span>
                </button>
                <button type="button" className="btn btn-light btn-sm" onClick={() => remove(s)}>{say("Delete")}<span className="sr-only"> {s.name}</span>
                </button>
              </div>
            )} />
          )}
        </section>
      )}
      {sets && builtIn.length > 0 && (
        <section className="card stack" aria-labelledby="built-in-sets">
          <h2 id="built-in-sets">{say("Built-in sets")}</h2>
          <p className="muted">{say("Ready for every school. The Quiz team keeps them up to date.")}</p>
          <SetTable sets={builtIn} caption={say("Built-in standard sets")} />
        </section>
      )}
      {sets && <ImportSet key={replacing?.setId ?? "new"} replacing={replacing} onCancel={() => setReplacing(null)}
                          onSaved={() => { setReplacing(null); load(); }} />}
      {confirmDialog}
    </div>
  );
}

function SetTable({ sets, caption, actions }: { sets: SetSummary[]; caption: string; actions?: (s: SetSummary) => React.ReactNode }) {
  const say = useSay();
  return (
    <div className="table-scroll table-stack" tabIndex={0} role="region" aria-label={say.known(caption)}>
      <table className="adm-table">
        <caption className="sr-only">{say.known(caption)}</caption>
        <thead>
          <tr>
            <th scope="col">{say("Name")}</th><th scope="col" className="num">{say("Standards")}</th><th scope="col">{say("Added")}</th>
            {actions && <th scope="col"><span className="sr-only">{say("Actions")}</span></th>}
          </tr>
        </thead>
        <tbody>
          {sets.map((s) => (
            <tr key={s.setId}>
              <th scope="row">{s.name}{s.licenceNote && <div className="muted">{s.licenceNote}</div>}</th>
              <td className="num" data-label={say("Standards")}>{s.standards}</td>
              <td data-label={say("Added")}>{new Date(s.importedAt).toLocaleDateString(pageTag())}</td>
              {actions && <td>{actions(s)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A set from a CSV file: check it (nothing saved), then save it, all rows or none. Replacing keeps the set's name. */
function ImportSet({ replacing, onSaved, onCancel }: { replacing: SetSummary | null; onSaved: () => void; onCancel: () => void }) {
  const say = useSay();
  const [name, setName] = useState(replacing?.name ?? "");
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [result, setResult] = useState<SetImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(save: boolean) {
    setBusy(true);
    setError(null);
    try {
      const r = await api<SetImportResult>(`/api/v1/admin/standard-sets/import?save=${save}`,
        { method: "POST", body: { name, csv, replaces: replacing?.setId ?? null } });
      setResult(r);
      if (r.saved) {
        toast(say("{name} was saved with {standards} standards.", { name: name.trim(), standards: r.standards }));
        onSaved();
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not read this file. Check it and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    if (file.size > 2_000_000) {
      setError("This file is bigger than 2 MB. A set has at most 5000 standards; split it into smaller sets.");
      return;
    }
    setError(null);
    setFileName(file.name);
    setResult(null);
    setCsv(await file.text());
    if (!name.trim()) setName(file.name.replace(/\.csv$/i, ""));
  }

  return (
    <section className="card stack" aria-labelledby="import-set">
      <h2 id="import-set">{replacing ? say("Replace {name}", { name: replacing.name }) : say("Import a set from a CSV file")}</h2>
      <p className="muted">
        {say.parts("Columns: {columns}. The parent code and grade band may be empty.", { columns: <code>code,parent_code,grade_band,text</code> })}{" "}
        <button type="button" className="link-button" onClick={() => download("standards-template.csv", SET_TEMPLATE)}>{say("Download the template")}</button>
      </p>
      <FloatingInput id="set-name" label={say("Name of the set")} type="text" maxLength={120} value={name}
                     onChange={(e) => { setName(e.target.value); setResult(null); }} />
      <label className={"file-drop" + (fileName ? " chosen" : "")}>
        <FileSpreadsheet aria-hidden="true" />
        <span className="file-drop-text">{fileName ?? say("Choose a CSV file")}</span>
        <span className="file-drop-sub">{fileName ? say("Choose another file to replace it") : say("A .csv file of at most 2 MB")}</span>
        <input type="file" accept=".csv,text/csv" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {result && !result.saved && (result.problems.length > 0 ? (
        <div className="alert alert-warning" role="status">
          <p>{result.problems.length === 1 ? say("1 line needs fixing. Nothing was saved.") : say("{n} lines need fixing. Nothing was saved.", { n: result.problems.length })}</p>
          <ul>{result.problems.slice(0, 20).map((p) => <li key={p.line + p.message}>{say("Line {line}: {message}", { line: p.line, message: say.known(p.message) })}</li>)}</ul>
          {result.problems.length > 20 && <p>{say("And {n} more.", { n: result.problems.length - 20 })}</p>}
        </div>
      ) : (
        <div className="alert alert-success" role="status">{say("All {standards} standards look right. Save to use them.", { standards: result.standards })}</div>
      ))}
      {result && !result.saved && result.preview.length > 0 && (
        <div className="table-scroll adm-scroll-short" tabIndex={0} role="region" aria-labelledby="import-set-rows">
          <table className="sticky-head adm-table">
            <caption id="import-set-rows" className="sr-only">{say("The first standards of the file")}</caption>
            <thead><tr><th scope="col">{say("Code")}</th><th scope="col">{say("Parent")}</th><th scope="col">{say("Grade band")}</th><th scope="col">{say("Text")}</th></tr></thead>
            <tbody>
              {result.preview.map((r) => (
                <tr key={r.code}><td>{r.code}</td><td>{r.parentCode}</td><td>{r.gradeBand}</td><td>{r.text}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className="row">
        <button className="btn btn-light" type="button" disabled={busy || !csv || !name.trim()} onClick={() => send(false)}>{say("Check the file")}</button>
        <button className="btn btn-primary" type="button"
                disabled={busy || !csv || !name.trim() || !result || result.saved || result.problems.length > 0}
                onClick={() => send(true)}>
          {replacing ? say("Replace the set") : say("Save the set")}
        </button>
        {replacing && <button className="btn btn-light" type="button" onClick={onCancel}>{say("Cancel")}</button>}
      </div>
    </section>
  );
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
