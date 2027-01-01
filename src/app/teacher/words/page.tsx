"use client";

import "@/theme/word-lists.css";
import { Languages, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { HowToPlay } from "@/components/HowToPlay";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { WORD_PRACTICE_HELP, WORD_PRACTICE_HOW } from "@/lib/howToPlay";
import { useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { draftOf, languageName, MAX_TITLE, WORD_LISTS, type WordListDetail, type WordListOverview, type WordListSummary } from "@/lib/wordLists";

/** Language learning: the word lists a teacher makes for their classes to practise. */
export default function WordListsRoute() {
  return (
    <AppFrame>
      <WordLists />
    </AppFrame>
  );
}

function WordLists() {
  const say = useSay();
  const me = useMe();
  const [overview, setOverview] = useState<WordListOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [making, setMaking] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setOverview(await api<WordListOverview>(WORD_LISTS));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load your word lists. Please try again.");
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function putBack(list: WordListSummary) {
    try {
      await api(WORD_LISTS + "/" + list.wordListId + "/restore", { method: "POST" });
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not bring the list back. Please try again.");
    }
  }

  async function remove(list: WordListSummary) {
    try {
      await api(WORD_LISTS + "/" + list.wordListId, { method: "DELETE" });
      setOverview((o) => o && { ...o, lists: o.lists.filter((l) => l.wordListId !== list.wordListId) });
      toast(say("“{title}” is deleted. What students learned is kept.", { title: list.title }), { label: say("Undo"), onClick: () => void putBack(list) });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not delete the list. Please try again.");
    }
  }

  return (
    <div className="stack">
      <PageHeader title={say("Word lists")} description={say("Words of a new language for your classes to practise: each student gets the words they need, on the day they need them.")}
                  action={overview && overview.lists.length > 0 && !making
                    ? <button type="button" className="btn btn-primary" onClick={() => setMaking(true)}>{say("Make a word list")}</button> : undefined} />
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!overview && !error && <LoadingState label={say("Loading your word lists")} />}
      {making && overview && <NewList overview={overview} onCancel={() => setMaking(false)} />}
      {overview && overview.lists.length === 0 && !making && (
        <EmptyState icon={Languages} title={say("No word lists yet")}
                    action={<button type="button" className="btn btn-primary" onClick={() => setMaking(true)}>{say("Make a word list")}</button>}>
          {say("A word list is up to 200 words with their meanings. Give it to a class, and each student practises about ten words at a time.")}
        </EmptyState>
      )}
      {overview && !making && <HowToPlay game={WORD_PRACTICE_HELP.title} how={WORD_PRACTICE_HOW} folded />}
      {overview && overview.lists.length > 0 && (
        <ul className="wl-lists">
          {overview.lists.map((list) => (
            <li key={list.wordListId} className="card">
              <div>
                <h2><Link href={"/teacher/words/" + list.wordListId}><bdi>{list.title}</bdi></Link></h2>
                <p className="muted">
                  {languageName(list.language, say)} · {say(list.words === 1 ? "{n} word" : "{n} words", { n: list.words })}
                  {list.withoutRecording > 0 && <> · {say("{n} without a recording", { n: list.withoutRecording })}</>}
                  {list.ownerName !== me.name && <> · {say("by {name}", { name: list.ownerName })}</>}
                </p>
                <p>{list.classes.length > 0 ? say("Given to {list}", { list: list.classes.join(", ") }) : say("Not given to a group yet")}</p>
              </div>
              {list.canEdit && (
                <button type="button" className="btn btn-ghost btn-icon" onClick={() => void remove(list)} aria-label={say("Delete {title}", { title: list.title })}>
                  <Trash2 aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NewList({ overview, onCancel }: { overview: WordListOverview; onCancel: () => void }) {
  const say = useSay();
  const [confirm, confirmDialog] = useConfirm();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState(overview.languages[0].code);
  const [meaningLanguage, setMeaningLanguage] = useState("en");
  const [making, setMaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function make(keepFlagged = false) {
    setMaking(true);
    setError(null);
    try {
      const list = await api<WordListDetail>(WORD_LISTS, { method: "POST", body: draftOf(title, language, meaningLanguage, [], [], keepFlagged) });
      router.push("/teacher/words/" + list.wordListId);
    } catch (e) {
      setMaking(false);
      if (e instanceof ApiError && e.code === "flagged_words") {
        const keep = await confirm({
          title: say("Keep these words?"), message: say.known(e.message),
          confirmLabel: say("Keep and save"), cancelLabel: say("Change them"),
        });
        if (keep) await make(true);
        return;
      }
      setError(e instanceof ApiError ? e.message : "IS Quiz could not make the list. Please try again.");
    }
  }

  return (
    <>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); void make(); }}>
        <h2>{say("Make a word list")}</h2>
        <FloatingInput label={say("Name of the list")} type="text" value={title} maxLength={MAX_TITLE} required autoFocus autoComplete="off" onChange={(e) => setTitle(e.target.value)} />
        <div className="wl-pair">
          <FloatingSelect label={say("Language of the words")} value={language} onChange={(e) => setLanguage(e.target.value)}>
            {overview.languages.map((l) => <option key={l.code} value={l.code}>{languageName(l.code, say)}</option>)}
          </FloatingSelect>
          <FloatingSelect label={say("Language of the meanings")} value={meaningLanguage} onChange={(e) => setMeaningLanguage(e.target.value)}>
            {overview.meaningLanguages.map((code) => <option key={code} value={code}>{languageName(code, say)}</option>)}
          </FloatingSelect>
        </div>
        <p className="hint">{say("The language of the words stays with the list: it decides how spelling is marked.")}</p>
        {error && <p className="alert alert-danger" role="alert">{say.known(error)}</p>}
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={making}>{making ? say("Saving…") : say("Make the list")}</button>
          <button type="button" className="btn btn-light" onClick={onCancel}>{say("Cancel")}</button>
        </div>
      </form>
      {confirmDialog}
    </>
  );
}
