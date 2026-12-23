"use client";

import { useId, useState } from "react";
import { FloatingTextarea } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { MAX_WORK, workText } from "@/lib/workNote";
import { useSay } from "@/lib/say";
import { RecordingBox } from "@/components/RecordingBox";

/**
 * Gap 22: after an answer, an optional box for the student to write how they got it. Saved for the teacher only; it
 * never changes the score and nothing is said about it being right or wrong.
 */
export function WorkBox({ code, attemptKey, index }: { code: string; attemptKey: string; index: number }) {
  const say = useSay();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function save() {
    const r = workText(text);
    if (!r.ok) { setProblem(r.problem); return; }
    setBusy(true);
    setProblem(null);
    try {
      await api("/api/v1/assignments/play/" + code + "/work", { method: "POST", body: { attemptKey, index, text: r.text } });
      setSaved(true);
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quiz could not save your working. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <div className="row pub-center-row">
        <button type="button" className="btn btn-light" onClick={() => setOpen(true)}>{say("Show your work (optional)")}</button>
      </div>
    );
  }
  return (
    <div className="card stack work-box">
      <FloatingTextarea id={id} label={say("How did you get your answer? Write it here. Only your teacher sees this.")}
                        rows={4} maxLength={MAX_WORK} value={text}
                        onChange={(e) => { setText(e.target.value); setSaved(false); }} />
      <p className="hint">{text.length} / {MAX_WORK}</p>
      {problem && <p className="field-error" role="alert">{say.known(problem)}</p>}
      <RecordingBox code={code} attemptKey={attemptKey} index={index} />
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy || text.trim() === ""} onClick={() => void save()}>
          {busy ? say("Saving…") : say("Save my working")}
        </button>
        {saved && <span role="status">{say("Saved. Your teacher can read it.")}</span>}
      </div>
    </div>
  );
}
