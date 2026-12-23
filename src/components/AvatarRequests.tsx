"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { api, ApiError, fetchBlobUrl } from "@/lib/api";
import { useSay } from "@/lib/say";
import type { PhotoRequest } from "@/lib/avatarPhoto";

/**
 * Gap 38: pictures students want as their avatar, waiting for a teacher of their class (or a school admin). The teacher looks at
 * each one and approves it or turns it down (the file is then deleted). Hidden when nothing is waiting.
 */
export function AvatarRequests() {
  const say = useSay();
  const id = useId();
  const [list, setList] = useState<PhotoRequest[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<PhotoRequest[]>("/api/v1/avatar-requests").then(setList)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the pictures waiting for you."));
  }, []);
  useEffect(load, [load]);
  useEffect(() => {
    let live = true;
    const made: string[] = [];
    (list ?? []).forEach((r) => {
      fetchBlobUrl("/api/v1/avatar-requests/" + r.userId + "/photo").then((u) => {
        made.push(u);
        if (live) setUrls((x) => ({ ...x, [r.userId]: u })); else URL.revokeObjectURL(u);
      }).catch(() => undefined);
    });
    return () => { live = false; made.forEach((u) => URL.revokeObjectURL(u)); };
  }, [list]);

  async function review(r: PhotoRequest, approve: boolean) {
    setError(null);
    try {
      await api("/api/v1/avatar-requests/" + r.userId + (approve ? "/approve" : "/reject"), { method: "POST", body: {} });
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not save your answer. Try again.");
    }
  }

  if (!list || list.length === 0) return error ? <div className="alert alert-danger" role="alert">{say.known(error)}</div> : null;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{say("Student pictures to approve ({n})", { n: list.length })}</h2>
      <p className="muted">{say("Students can use their own picture as their avatar once a teacher approves it. Only the student and their teachers ever see it.")}</p>
      <ul className="stack">
        {list.map((r) => (
          <li key={r.userId} className="row">
            {urls[r.userId]
              /* eslint-disable-next-line @next/next/no-img-element */
              ? <img src={urls[r.userId]} alt={say("Picture from {name}", { name: r.name })} width={96} height={96} style={{ objectFit: "cover", borderRadius: 8 }} />
              : <span className="muted">{say("Loading the picture…")}</span>}
            <strong>{r.name}</strong>
            <button type="button" className="btn btn-primary" onClick={() => void review(r, true)}>{say("Approve")}</button>
            <button type="button" className="btn" onClick={() => void review(r, false)}>{say("Turn down")}</button>
          </li>
        ))}
      </ul>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
    </section>
  );
}
