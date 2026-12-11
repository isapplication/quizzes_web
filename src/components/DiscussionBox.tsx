"use client";

import { useEffect, useId, useState } from "react";
import { FloatingTextarea } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { commentProblem, countText, MAX_COMMENT } from "@/lib/discussion";

interface Posted { id: string; name: string; body: string; at: string; mine: boolean }
interface Discussion { enabled: boolean; comments: Posted[] }

/**
 * Gap 23: the class discussion under a question the student has just answered. Shown only when the teacher has switched
 * the discussion on; the answer is already given, so what is said here cannot give it away. Plain text, no links.
 */
export function DiscussionBox({ code, attemptKey, index }: { code: string; attemptKey: string; index: number }) {
  const id = useId();
  const [data, setData] = useState<Discussion | null>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    api<Discussion>("/api/v1/assignments/play/" + code + "/discussion", { method: "POST", body: { attemptKey, index } })
      .then((d) => { if (live) setData(d); })
      .catch(() => { if (live) setData({ enabled: false, comments: [] }); });
    return () => { live = false; };
  }, [code, attemptKey, index]);

  if (!data || !data.enabled) return null;

  async function post() {
    const bad = commentProblem(text);
    if (bad) { setProblem(bad); return; }
    setBusy(true);
    setProblem(null);
    try {
      const c = await api<Posted>("/api/v1/assignments/play/" + code + "/comment", { method: "POST", body: { attemptKey, index, text: text.trim() } });
      setData((d) => (d ? { ...d, comments: [...d.comments, c] } : d));
      setText("");
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quizplayo could not post your comment. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="row pub-center-row">
        <button type="button" className="btn btn-light" onClick={() => setOpen(true)}>
          Class discussion ({countText(data.comments.length)})
        </button>
      </div>
    );
  }
  return (
    <section className="card stack discussion-box" aria-label="Class discussion">
      <strong>Class discussion</strong>
      {data.comments.length === 0 ? <p className="hint">No comments yet. Be the first.</p> : (
        <ul className="discussion-list">
          {data.comments.map((c) => (
            <li key={c.id}><strong>{c.mine ? "You" : c.name}:</strong> {c.body}</li>
          ))}
        </ul>
      )}
      <FloatingTextarea id={id} label="Add a comment (your teacher can read all of them)"
                        rows={2} maxLength={MAX_COMMENT} value={text} onChange={(e) => setText(e.target.value)} />
      <p className="hint">{text.length} / {MAX_COMMENT}. No links, please.</p>
      {problem && <p className="field-error" role="alert">{problem}</p>}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy || text.trim() === ""} onClick={() => void post()}>
          {busy ? "Posting…" : "Post"}
        </button>
        <button type="button" className="btn btn-light" onClick={() => setOpen(false)}>Close</button>
      </div>
    </section>
  );
}
