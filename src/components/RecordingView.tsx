"use client";

import { useEffect, useState } from "react";
import { api, ApiError, fetchBlobUrl } from "@/lib/api";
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
  const numbers = Object.keys(recordings).map(Number).filter((n) => n > 0).sort((a, b) => a - b);
  if (numbers.length === 0) return null;
  return (
    <details className="work-notes">
      <summary>Their recordings ({numbers.length})</summary>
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
  const [url, setUrl] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function show() {
    setProblem(null);
    try { setUrl(await fetchBlobUrl(path)); } catch (e) { setProblem(e instanceof ApiError ? e.message : "Quizplayo could not open it."); }
  }

  async function remove() {
    if (!window.confirm("Remove this " + kindLabel(kind).toLowerCase() + "? The student's file is deleted and cannot be brought back.")) return;
    try { await api(path, { method: "DELETE" }); onChanged(); } catch (e) { setProblem(e instanceof ApiError ? e.message : "Quizplayo could not remove it."); }
  }

  return (
    <li>
      <strong>Question {number}: {kindLabel(kind)}</strong>{" "}
      {!url && <button type="button" className="btn btn-light btn-sm" onClick={() => void show()}>{kind === "AUDIO" ? "Play" : "Open"}</button>}{" "}
      <button type="button" className="btn btn-light btn-sm" onClick={() => void remove()}>Remove</button>
      {url && kind === "AUDIO" && <div><audio controls autoPlay src={url} /></div>}
      {url && kind === "VIDEO" && <div><video controls playsInline autoPlay src={url} style={{ maxWidth: "100%", maxHeight: 320 }} /></div>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url && kind === "PHOTO" && <div><img src={url} alt={"Question " + number + ", the student's photo"} style={{ maxWidth: "100%", maxHeight: 320 }} /></div>}
      {problem && <p className="field-error" role="alert">{problem}</p>}
    </li>
  );
}
