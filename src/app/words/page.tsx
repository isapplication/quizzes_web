"use client";

import { Languages } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { ListsToPractise, MY_WORDS } from "@/components/words/MyWordLists";
import { type PracticeCalls, WordPractice } from "@/components/words/WordPractice";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import type { Marked, MyWordList, Practice } from "@/lib/wordPractice";

/** A student's word lists, and the practice of the one in the address (/words?list=…). */
export default function MyWordsRoute() {
  return (
    <AppFrame>
      <Suspense><MyWords /></Suspense>
    </AppFrame>
  );
}

function MyWords() {
  const say = useSay();
  const router = useRouter();
  const listId = useSearchParams().get("list");
  const [lists, setLists] = useState<MyWordList[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState(1);

  const load = useCallback(async () => {
    setError(null);
    try {
      setLists(await api<MyWordList[]>(MY_WORDS));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load your words. Check your connection and try again.");
    }
  }, []);
  // Loaded again after each practice, so the counts are true.
  useEffect(() => { void load(); }, [load, listId]);

  const calls = useMemo<PracticeCalls | null>(() => listId === null ? null : {
    load: (sound) => api<Practice>(MY_WORDS + "/practice?list=" + encodeURIComponent(listId) + "&sound=" + sound),
    send: (task, answers) => api<Marked[]>(MY_WORDS + "/answers", { method: "POST", body: { task, answers } }),
  }, [listId]);

  const list = lists?.find((l) => l.wordListId === listId);
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!lists) return <LoadingState label={say("Loading your words")} />;
  if (calls && list) {
    return (
      <div className="stack">
        <h1 className="wp-title"><bdi>{list.title}</bdi></h1>
        <WordPractice key={listId + ":" + session} language={list.language} calls={calls} onLeave={() => router.push("/words")} onAgain={() => setSession(session + 1)} />
      </div>
    );
  }
  return (
    <div className="stack">
      <PageHeader title={say("Words to practise")} description={say("About ten words at a time. A word you miss comes back tomorrow; one you know comes back later.")} />
      {listId && <p className="alert alert-warning" role="status">{say("Your teacher has taken this list away.")}</p>}
      {lists.length === 0
        ? <EmptyState icon={Languages} title={say("No words yet")}>{say("When your teacher gives your class a word list, it is here.")}</EmptyState>
        : <section className="card"><ListsToPractise lists={lists} /></section>}
    </div>
  );
}
