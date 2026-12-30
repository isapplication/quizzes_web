"use client";

import "@/theme/word-lists.css";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { type KeyboardEvent, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { ListClasses } from "@/components/words/ListClasses";
import { ListProgress } from "@/components/words/ListProgress";
import { TryPractice } from "@/components/words/TryPractice";
import { WordsEditor } from "@/components/words/WordsEditor";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { languageName, WORD_LISTS, type WordListDetail } from "@/lib/wordLists";

const TABS = [
  { id: "words", label: "Words" },
  { id: "classes", label: "Classes" },
  { id: "progress", label: "Progress" },
  { id: "try", label: "Try it yourself" },
] as const;

/** One word list: its words, its classes, what they know of it, and the practice for the teacher to try. */
export default function WordListRoute() {
  return (
    <AppFrame>
      <Suspense><WordListPage /></Suspense>
    </AppFrame>
  );
}

function WordListPage() {
  const say = useSay();
  const router = useRouter();
  const { wordListId } = useParams<{ wordListId: string }>();
  const tabInAddress = useSearchParams().get("tab");
  const tab = TABS.find((t) => t.id === tabInAddress)?.id ?? "words";
  const [list, setList] = useState<WordListDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tabs = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setList(await api<WordListDetail>(WORD_LISTS + "/" + wordListId));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load this word list. Please try again.");
    }
  }, [wordListId]);
  useEffect(() => { void load(); }, [load]);

  const show = (id: string) => router.replace("/teacher/words/" + wordListId + (id === "words" ? "" : "?tab=" + id), { scroll: false });

  function moveWithArrows(e: KeyboardEvent) {
    const steps: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };
    const step = (steps[e.key] ?? 0) * (getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1);
    if (!step) return;
    e.preventDefault();
    const next = (TABS.findIndex((t) => t.id === tab) + step + TABS.length) % TABS.length;
    tabs.current?.querySelectorAll("button")[next].focus();
    show(TABS[next].id);
  }

  return (
    <div className="stack">
      <PageHeader title={list?.title ?? say("Word list")} crumbs={[{ href: "/teacher/words", label: "Word lists" }]}
                  description={list && !list.canEdit ? say("This is {name}'s list. You can see it, and only they can change it.", { name: list.ownerName }) : undefined} />
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!list && !error && <LoadingState label={say("Loading the word list")} />}
      {list && (
        <>
          <div ref={tabs} className="tabs adm-tabs" role="tablist" aria-label={say("Word list")} onKeyDown={moveWithArrows}>
            {TABS.map((t) => (
              <button key={t.id} id={"tab-" + t.id} type="button" role="tab" aria-selected={tab === t.id} aria-controls={"panel-" + t.id}
                      tabIndex={tab === t.id ? 0 : -1} onClick={() => show(t.id)}>{say(t.label)}</button>
            ))}
          </div>
          {/* The words stay in the page while another tab shows, so what is typed and not saved is not lost. */}
          <div id="panel-words" role="tabpanel" aria-labelledby="tab-words" hidden={tab !== "words"}>
            {list.canEdit ? <WordsEditor list={list} onSaved={setList} /> : <WordsToRead list={list} />}
          </div>
          {tab === "classes" && <div id="panel-classes" role="tabpanel" aria-labelledby="tab-classes"><ListClasses list={list} onSaved={setList} /></div>}
          {tab === "progress" && <div id="panel-progress" role="tabpanel" aria-labelledby="tab-progress"><ListProgress list={list} /></div>}
          {tab === "try" && <div id="panel-try" role="tabpanel" aria-labelledby="tab-try"><TryPractice list={list} /></div>}
        </>
      )}
    </div>
  );
}

function WordsToRead({ list }: { list: WordListDetail }) {
  const say = useSay();
  return (
    <div className="card table-stack">
      <table>
        <thead><tr><th scope="col">{languageName(list.language.code, say)}</th><th scope="col">{say("Meaning")}</th></tr></thead>
        <tbody>
          {list.words.map((w) => (
            <tr key={w.wordId}>
              <th scope="row" lang={list.language.code}><bdi>{w.word}</bdi></th>
              <td data-label={say("Meaning")} lang={list.meaningLanguage}><bdi>{w.meaning}</bdi></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
