"use client";

import { useMemo, useState } from "react";
import { EmptyState } from "@/components/ui/States";
import { type PracticeCalls, WordPractice } from "@/components/words/WordPractice";
import { api } from "@/lib/api";
import { useSay } from "@/lib/say";
import type { Marked, Practice } from "@/lib/wordPractice";
import { WORD_LISTS, type WordListDetail } from "@/lib/wordLists";

type Grades = "3-5" | "6-12";

/** "Try it yourself": the student's own practice screens over the saved list. The server marks it and saves nothing. */
export function TryPractice({ list }: { list: WordListDetail }) {
  const say = useSay();
  const [grades, setGrades] = useState<Grades>("3-5");
  /** 0: not started; each new practice counts up, so it starts afresh. */
  const [practice, setPractice] = useState(0);

  const calls = useMemo<PracticeCalls>(() => {
    const address = WORD_LISTS + "/" + list.wordListId + "/try";
    return {
      load: (sound) => api<Practice>(address + "?sound=" + sound),
      send: (task, answers) => api<Marked[]>(address + "/answers", { method: "POST", body: { task, answers } }),
    };
  }, [list.wordListId]);

  if (list.words.length === 0) {
    return <EmptyState title={say("No words to try yet")}>{say("Add words on the Words tab and save them. Then do the practice here the way your students will.")}</EmptyState>;
  }
  if (practice > 0) {
    return (
      <div className="stack">
        <p className="muted">{say("You are trying this list. Nothing is saved.")}</p>
        <WordPractice key={practice} language={list.language.code} calls={calls} tilesFirst={grades === "3-5"}
                      onLeave={() => setPractice(0)} onAgain={() => setPractice(practice + 1)} />
      </div>
    );
  }
  return (
    <section className="card stack">
      <h2>{say("Do a practice yourself")}</h2>
      <p>{say("The screens your students see, with the words you last saved. Half the words are asked as new and half as if you had practised them before. Nothing is saved.")}</p>
      <fieldset className="wl-grades">
        <legend>{say("Try it as")}</legend>
        <label><input type="radio" name="grades" checked={grades === "3-5"} onChange={() => setGrades("3-5")} />{" "}{say("Grades 3 to 5: spell with letter tiles")}</label>
        <label><input type="radio" name="grades" checked={grades === "6-12"} onChange={() => setGrades("6-12")} />{" "}{say("Grades 6 to 12: type the word")}</label>
      </fieldset>
      <div><button type="button" className="btn btn-primary" onClick={() => setPractice(1)}>{say("Start the practice")}</button></div>
    </section>
  );
}
