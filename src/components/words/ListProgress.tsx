"use client";

import { useCallback, useEffect, useState } from "react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { byName } from "@/lib/classGroups";
import { pageTag } from "@/lib/pageTag";
import { useSay } from "@/lib/say";
import { type ClassProgress, WORD_LISTS, type WordListDetail } from "@/lib/wordLists";

/** The Progress tab: what one class knows of the list, most missed words first, and its students in name order. No places, no scores. */
export function ListProgress({ list }: { list: WordListDetail }) {
  const say = useSay();
  const given = list.classes.filter((c) => c.given);
  const [classCode, setClassCode] = useState(given[0]?.code ?? "");
  const [progress, setProgress] = useState<ClassProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!classCode) return;
    setError(null);
    setProgress(null);
    try {
      setProgress(await api<ClassProgress>(WORD_LISTS + "/" + list.wordListId + "/progress?class=" + encodeURIComponent(classCode)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load the progress. Please try again.");
    }
  }, [classCode, list.wordListId]);
  useEffect(() => { void load(); }, [load]);

  if (given.length === 0) {
    return <EmptyState title={say("Not given to a batch yet")}>{say("Give the list to a batch on the Batches tab. What the batch knows is then shown here.")}</EmptyState>;
  }
  const practised = progress?.students.some((s) => s.lastPractised !== null);
  return (
    <div className="stack">
      {given.length > 1 && (
        <FloatingSelect label={say("Batch")} value={classCode} onChange={(e) => setClassCode(e.target.value)}>
          {byName(given).map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
        </FloatingSelect>
      )}
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!progress && !error && <LoadingState label={say("Loading the progress")} />}
      {progress && !practised && (
        <EmptyState title={say("Nobody has practised yet")}>
          {say("Students of {batch} find the list on their home page, under “Words to practise”.", { batch: progress.className })}
        </EmptyState>
      )}
      {progress && practised && (
        <>
          <section className="card stack table-stack">
            <h2>{say("Words, most missed first")}</h2>
            <p className="muted">{say("A word is known after five right answers in a row, spread over weeks.")}</p>
            <table>
              <thead>
                <tr><th scope="col">{say("Word")}</th><th scope="col">{say("Meaning")}</th><th scope="col" className="num">{say("Know it")}</th>
                  <th scope="col" className="num">{say("Learning it")}</th><th scope="col" className="num">{say("Not met yet")}</th><th scope="col" className="num">{say("Times missed")}</th></tr>
              </thead>
              <tbody>
                {progress.words.map((w) => (
                  <tr key={w.wordId}>
                    <th scope="row" lang={list.language.code}><bdi>{w.word}</bdi></th>
                    <td data-label={say("Meaning")} lang={list.meaningLanguage}><bdi>{w.meaning}</bdi></td>
                    <td className="num" data-label={say("Know it")}>{w.known}</td>
                    <td className="num" data-label={say("Learning it")}>{w.learning}</td>
                    <td className="num" data-label={say("Not met yet")}>{w.notMet}</td>
                    <td className="num" data-label={say("Times missed")}>{w.missed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          <section className="card stack table-stack">
            <h2>{say("Students")}</h2>
            <table>
              <thead>
                <tr><th scope="col">{say("Student")}</th><th scope="col" className="num">{say("Words known")}</th>
                  <th scope="col" className="num">{say("Words being learned")}</th><th scope="col">{say("Last practised")}</th></tr>
              </thead>
              <tbody>
                {progress.students.map((s) => (
                  <tr key={s.userId}>
                    <th scope="row"><bdi>{s.name}</bdi></th>
                    <td className="num" data-label={say("Words known")}>{s.known}</td>
                    <td className="num" data-label={say("Words being learned")}>{s.learning}</td>
                    <td data-label={say("Last practised")}>{s.lastPractised ? new Date(s.lastPractised).toLocaleDateString(pageTag()) : say("Not yet")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
