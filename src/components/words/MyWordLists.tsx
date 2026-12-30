"use client";

import "@/theme/word-lists.css";
import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { api } from "@/lib/api";
import { useSay } from "@/lib/say";
import { languageName } from "@/lib/wordLists";
import { listLine, type MyWordList } from "@/lib/wordPractice";

export const MY_WORDS = "/api/v1/me/words";

/** "Words to practise" on a student's home; nothing at all for a student without a list. */
export function MyWordListsCard() {
  const say = useSay();
  const id = useId();
  const [lists, setLists] = useState<MyWordList[]>([]);
  useEffect(() => {
    api<MyWordList[]>(MY_WORDS).then(setLists).catch(() => setLists([]));
  }, []);
  if (lists.length === 0) return null;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{say("Words to practise")}</h2>
      <ListsToPractise lists={lists} />
    </section>
  );
}

export function ListsToPractise({ lists }: { lists: MyWordList[] }) {
  const say = useSay();
  return (
    <ul className="wl-mine">
      {lists.map((list) => (
        <li key={list.wordListId}>
          <div>
            <strong><bdi>{list.title}</bdi></strong>
            <p className="muted">{languageName(list.language, say)} · {listLine(list, say)}</p>
          </div>
          {list.due + list.newWords > 0 && (
            <Link className={list.due > 0 ? "btn btn-primary" : "btn btn-light"} href={"/words?list=" + list.wordListId}>
              {list.due > 0 ? say("Practise") : say("Learn new words")}<span className="sr-only">{" "}{list.title}</span>
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
