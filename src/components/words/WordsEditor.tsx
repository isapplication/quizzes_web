"use client";

import { ClipboardPaste, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { toast } from "@/components/ui/Toast";
import { useReportBusy, WordRecorder } from "@/components/words/WordRecorder";
import { api, ApiError } from "@/lib/api";
import { PICTURE, pictureProblem, uploadPicture } from "@/lib/media";
import { useSay } from "@/lib/say";
import {
  draftOf, languageName, MAX_MEANING, MAX_TITLE, MAX_WORD, MAX_WORDS, newRow, readPasted, rowOf, rowProblem, sameMeaning, type UnreadLine,
  WORD_LISTS, type WordListDetail, type WordRow,
} from "@/lib/wordLists";

/** The Words tab: a list's name and its words, typed one by one or pasted, saved together. */
export function WordsEditor({ list, onSaved }: { list: WordListDetail; onSaved: (list: WordListDetail) => void }) {
  const say = useSay();
  const [title, setTitle] = useState(list.title);
  const [rows, setRows] = useState<WordRow[]>(() => list.words.map(rowOf));
  const [removed, setRemoved] = useState<string[]>([]);
  const [changed, setChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  // Recordings and pictures on their way: saving now would lose them, as a new word's row is replaced by the saved one.
  const [beingAdded, setBeingAdded] = useState(0);
  const countAdding = useCallback((busy: boolean) => setBeingAdded((n) => n + (busy ? 1 : -1)), []);
  const [problem, setProblem] = useState<{ key?: string; message: string } | null>(null);
  const [pasting, setPasting] = useState(list.words.length === 0);
  const [confirm, confirmDialog] = useConfirm();
  const [focusRow, setFocusRow] = useState<string | null>(null);

  useEffect(() => {
    if (!changed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  function change(key: string, change: Partial<WordRow>) {
    setRows((all) => all.map((row) => (row.key === key ? { ...row, ...change } : row)));
    setChanged(true);
  }

  function addRow() {
    const row = newRow();
    setRows((all) => [...all, row]);
    setFocusRow(row.key);
  }

  function remove(row: WordRow) {
    setRows((all) => all.filter((r) => r.key !== row.key));
    if (row.wordId) setRemoved((ids) => [...ids, row.wordId!]);
    setChanged(true);
  }

  async function save(keepFlagged = false) {
    const unfinished = rowProblem(rows, say);
    if (unfinished || !title.trim()) {
      setProblem(unfinished ?? { message: "Give the list a name." });
      setFocusRow(unfinished?.key ?? null);
      return;
    }
    setSaving(true);
    setProblem(null);
    try {
      const saved = await api<WordListDetail>(WORD_LISTS + "/" + list.wordListId, {
        method: "PUT", body: draftOf(title, list.language.code, list.meaningLanguage, rows, removed, keepFlagged),
      });
      setRows(saved.words.map(rowOf));
      setRemoved([]);
      setChanged(false);
      onSaved(saved);
      toast(say("The list is saved."));
    } catch (e) {
      if (e instanceof ApiError && e.code === "flagged_words") {
        setSaving(false);
        const keep = await confirm({
          title: say("Keep these words?"), message: say.known(e.message),
          confirmLabel: say("Keep and save"), cancelLabel: say("Change them"),
        });
        if (keep) await save(true);
        return;
      }
      setProblem({ message: e instanceof ApiError ? e.message : "IS Quiz could not save the list. Your changes are still here: try again." });
    } finally {
      setSaving(false);
    }
  }

  const silent = rows.filter((row) => row.word.trim() && !row.audioUrl).length;
  const twoWords = sameMeaning(rows);
  const full = rows.length >= MAX_WORDS;
  return (
    <div className="stack">
      {/* Closed while saving: the reply replaces the rows, and would take what is typed meanwhile with it. */}
      <fieldset className="stack pub-fieldset" disabled={saving}>
        <legend className="sr-only">{say("Words")}</legend>
        <div className="card stack">
          <FloatingInput label={say("Name of the list")} type="text" maxLength={MAX_TITLE} value={title} required autoComplete="off"
                         onChange={(e) => { setTitle(e.target.value); setChanged(true); }} />
          <p className="muted">
            {say("{language} words, with their meaning in {meaning}.",
              { language: languageName(list.language.code, say), meaning: languageName(list.meaningLanguage, say) })}
          </p>
          <div>
            <button type="button" className="btn btn-light" aria-expanded={pasting} onClick={() => setPasting(!pasting)}>
              <ClipboardPaste aria-hidden="true" />{say("Paste words")}
            </button>
          </div>
          {pasting && <PasteWords rows={rows} unsaved={changed} onAdd={(added) => { setRows((all) => [...all.filter((r) => r.word || r.meaning || r.wordId), ...added]); setChanged(true); }} />}
        </div>

        {silent > 0 && (
          <p className="alert alert-warning">
            {say(silent === 1 ? "{n} word has no recording. Some devices have no voice for this language and stay silent: record it so every student can hear it."
              : "{n} words have no recording. Some devices have no voice for this language and stay silent: record them so every student can hear them.", { n: silent })}
          </p>
        )}
        {twoWords && (
          <p className="alert alert-warning">
            {say("Two words mean “{meaning}”. Add each one to the other's accepted spellings, or a student who types the other word is marked wrong.", { meaning: twoWords })}
          </p>
        )}

        <ol className="wl-rows">
          {rows.map((row, i) => (
            <WordFields key={row.key} row={row} number={i + 1} list={list} invalid={problem?.key === row.key} focused={focusRow === row.key}
                        onChange={(c) => change(row.key, c)} onRemove={() => remove(row)} onBusy={countAdding} />
          ))}
        </ol>
        <div className="row">
          <button type="button" className="btn btn-light" disabled={full} onClick={addRow}><Plus aria-hidden="true" />{say("Add a word")}</button>
          <span className="muted">{say("{n} of {m} words", { n: rows.length, m: MAX_WORDS })}</span>
        </div>
      </fieldset>

      <div className="wl-save">
        {problem && <p className="alert alert-danger" role="alert">{say.known(problem.message)}</p>}
        <div className="row">
          <button type="button" className="btn btn-primary" disabled={saving || !changed || beingAdded > 0} onClick={() => void save()}>{saving ? say("Saving…") : say("Save")}</button>
          <span className="muted" role="status">{changed ? say("You have changes that are not saved.") : say("All changes are saved.")}</span>
          {/* Not announced: a screen reader's voice would be on the recording. */}
          {beingAdded > 0 && <span className="muted">{say("You can save when the recording or picture has been added.")}</span>}
        </div>
      </div>
      {confirmDialog}
    </div>
  );
}

function PasteWords({ rows, unsaved, onAdd }: { rows: WordRow[]; unsaved: boolean; onAdd: (added: WordRow[]) => void }) {
  const say = useSay();
  const id = useId();
  const [text, setText] = useState("");
  const [unread, setUnread] = useState<UnreadLine[]>([]);
  const [added, setAdded] = useState<number | null>(null);

  function add() {
    const read = readPasted(text, rows, say);
    onAdd(read.rows);
    setAdded(read.rows.length);
    setUnread(read.unread);
    // Only the lines still to be put right stay in the box.
    setText(read.unread.map((line) => line.text).join("\n"));
  }

  return (
    <div className="stack">
      <div className="field">
        <label htmlFor={id}>{say("One word on each line")}</label>
        <textarea id={id} rows={6} dir="auto" value={text} aria-describedby={id + "-hint"} spellCheck={false} autoCapitalize="none"
                  onChange={(e) => setText(e.target.value)} />
        <p className="hint" id={id + "-hint"}>{say("The word, a comma, then its meaning. Or copy two columns from a spreadsheet: words first, meanings second.")}</p>
      </div>
      <div><button type="button" className="btn btn-light" disabled={!text.trim()} onClick={add}>{say("Add these words")}</button></div>
      <div role="status">
        {added !== null && unsaved && <p>{say(added === 1 ? "{n} word added below. Save the list to keep it." : "{n} words added below. Save the list to keep them.", { n: added })}</p>}
        {unread.length > 0 && (
          <div className="alert alert-warning">
            <strong>{say(unread.length === 1 ? "{n} line was not added:" : "{n} lines were not added:", { n: unread.length })}</strong>
            <ul>
              {unread.slice(0, 20).map((line) => <li key={line.line}><bdi>{line.text.slice(0, 80)}</bdi>: {line.reason}</li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function WordFields({ row, number, list, invalid, focused, onChange, onRemove, onBusy }: {
  row: WordRow; number: number; list: WordListDetail; invalid: boolean; focused: boolean;
  onChange: (change: Partial<WordRow>) => void; onRemove: () => void; onBusy: (busy: boolean) => void;
}) {
  const say = useSay();
  const [more, setMore] = useState(false);
  const item = useRef<HTMLLIElement>(null);
  const word = row.word.trim() || say("word {n}", { n: number });
  useEffect(() => {
    if (focused) item.current?.querySelector("input")?.focus();
  }, [focused]);
  return (
    <li ref={item} className="card wl-row" data-invalid={invalid || undefined}>
      <span className="wl-number" aria-hidden="true">{number}</span>
      <div className="wl-pair">
        <FloatingInput label={say("Word")} type="text" lang={list.language.code} dir={list.language.rightToLeft ? "rtl" : "ltr"} maxLength={MAX_WORD}
                       value={row.word} autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-invalid={invalid || undefined}
                       onChange={(e) => onChange({ word: e.target.value })} />
        <FloatingInput label={say("Meaning")} type="text" lang={list.meaningLanguage} dir="auto" maxLength={MAX_MEANING}
                       value={row.meaning} autoComplete="off" aria-invalid={invalid || undefined} onChange={(e) => onChange({ meaning: e.target.value })} />
      </div>
      <WordRecorder word={word} audioUrl={row.audioUrl} onChange={(sound) => onChange(sound ?? { audioId: null, audioUrl: null })} onBusy={onBusy} />
      <details className="wl-more" onToggle={(e) => setMore(e.currentTarget.open)}>
        <summary>{say("Other spellings and a picture")}<span className="sr-only">{" "}{word}</span></summary>
        {more && (
          <div className="stack">
            <div className="field">
              <FloatingInput label={say("Other spellings to accept")} type="text" lang={list.language.code} value={row.alsoAccept} autoComplete="off"
                             autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={(e) => onChange({ alsoAccept: e.target.value })} />
              <p className="hint">{say("Up to 5, with a comma between them: el perro, un perro.")}</p>
            </div>
            <WordPicture row={row} word={word} onChange={onChange} onBusy={onBusy} />
          </div>
        )}
      </details>
      <button type="button" className="btn btn-ghost btn-icon wl-remove" onClick={onRemove} aria-label={say("Remove {word}", { word })}><Trash2 aria-hidden="true" /></button>
    </li>
  );
}

function WordPicture({ row, word, onChange, onBusy }: {
  row: WordRow; word: string; onChange: (change: Partial<WordRow>) => void; onBusy: (busy: boolean) => void;
}) {
  const say = useSay();
  const input = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState(false);
  useReportBusy(adding, onBusy);
  const [problem, setProblem] = useState<string | null>(null);

  async function add(file: File | undefined) {
    if (!file) return;
    const wrongFile = pictureProblem(file);
    setProblem(wrongFile);
    if (wrongFile) return;
    setAdding(true);
    try {
      const saved = await uploadPicture(file);
      onChange({ pictureId: saved.mediaId, pictureUrl: saved.url });
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "IS Quiz could not add that picture. Please try again.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <div>
      <input ref={input} type="file" accept={PICTURE.accept} hidden aria-hidden="true" tabIndex={-1}
             onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; void add(file); }} />
      <div className="row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {row.pictureUrl && <img className="wl-picture" src={row.pictureUrl} alt={say("The picture of {word}", { word })} />}
        <button type="button" className="btn btn-light" disabled={adding} onClick={() => input.current?.click()}>
          {adding ? say("Adding…") : row.pictureUrl ? say("Change the picture") : say("Add a picture")}
        </button>
        {row.pictureId && <button type="button" className="btn btn-light" onClick={() => onChange({ pictureId: null, pictureUrl: null })}>{say("Remove the picture")}</button>}
      </div>
      <p className="hint">{say("Students see it with the meaning, so choose one with no writing on it.")}</p>
      {problem && <p className="hint hint-danger" role="alert">{say.known(problem)}</p>}
    </div>
  );
}
