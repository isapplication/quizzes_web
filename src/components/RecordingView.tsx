"use client";

import { useEffect, useState } from "react";
import { api, ApiError, fetchBlobUrl } from "@/lib/api";
import { useSay } from "@/lib/say";
import { kindLabel } from "@/lib/recorder";

/**
 * Gaps 19, 20 and 22: what one student added to their questions, for the assignment's teacher: play it or view it, or
 * remove it. The file is fetched with the teacher's own sign-in each time and is never cached.
 */
export function RecordingView({ assignmentId, attemptId, recordings, onChanged }: {
  assignmentId: string;
  attemptId: string;
  recordings: Record<string, string>;
  onChanged: () => void;
}) {
  const say = useSay();
  const numbers = Object.keys(recordings).map(Number).filter((n) => n > 0).sort((a, b) => a - b);
  if (numbers.length === 0) return null;
  return (
    <details className="work-notes">
      <summary>{say("Their recordings ({n})", { n: numbers.length })}</summary>
      <ul>
        {numbers.map((n) => (
          <Item key={n} path={"/api/v1/assignments/" + assignmentId + "/attempts/" + attemptId + "/recordings/" + n}
                number={n} kind={recordings[String(n)]} onChanged={onChanged} />
        ))}
      </ul>
    </details>
  );
}

function Item({ path, number, kind, onChanged }: { path: string; number: number; kind: string; onChanged: () => void }) {
  const say = useSay();
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function show() {
    setProblem(null);
    try { setUrl(await fetchBlobUrl(path)); } catch (e) { setProblem(e instanceof ApiError ? e.message : "Quiz could not open it."); }
  }

  async function remove() {
    if (!window.confirm(say("Remove this {kind}? The student's file is deleted and cannot be brought back.", { kind: say.known(kindLabel(kind)).toLowerCase() }))) return;
    try { await api(path, { method: "DELETE" }); onChanged(); } catch (e) { setProblem(e instanceof ApiError ? e.message : "Quiz could not remove it."); }
  }

  return (
    <li>
      <strong>{say("Question {number}: {kind}", { number, kind: say.known(kindLabel(kind)) })}</strong>{" "}
      {!url && <button type="button" className="btn btn-light btn-sm" onClick={() => void show()}>{kind === "AUDIO" ? say("Play") : say("Open")}</button>}{" "}
      <button type="button" className="btn btn-light btn-sm" onClick={() => void remove()}>{say("Remove")}</button>
      {url && kind === "AUDIO" && <div><audio controls autoPlay src={url} /></div>}
      {url && kind === "VIDEO" && <div><video controls playsInline autoPlay src={url} style={{ maxWidth: "100%", maxHeight: 320 }} /></div>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && kind === "PHOTO" && <div><img src={url} alt={say("Question {number}, the student's photo", { number })} style={{ maxWidth: "100%", maxHeight: 320 }} /></div>}
      {problem && <p className="field-error" role="alert">{say.known(problem)}</p>}
    </li>
  );
}
