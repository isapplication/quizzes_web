"use client";

import { useCallback, useEffect, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { MAX_MINUTES, MIN_MINUTES, timeLimitMinutes, timeLimitProblem, timeLimitText } from "@/lib/timeLimit";

interface View { minutes: number | null; handIn: boolean }

/**
 * Part run P2: a time limit on a test handed in at the end. Each student's countdown starts when they start; when it runs
 * out their page hands the test in. Shown only on a hand-in assignment.
 */
export function TimeLimitAdmin({ assignmentId }: { assignmentId: string }) {
  const [view, setView] = useState<View | null>(null);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const path = "/api/v1/assignments/" + assignmentId + "/time-limit";

  const load = useCallback(() => {
    api<View>(path).then((v) => { setView(v); setText(v.minutes == null ? "" : String(v.minutes)); })
      .catch((e: unknown) => setProblem(e instanceof ApiError ? e.message : "Quizplayo could not load this setting."));
  }, [path]);
  useEffect(load, [load]);

  if (!view?.handIn) return null;
  const bad = timeLimitProblem(text);

  async function save() {
    setProblem(null);
    setSaved(false);
    try {
      await api(path, { method: "PUT", body: { minutes: timeLimitMinutes(text) } });
      setSaved(true);
      load();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quizplayo could not save that. Try again.");
    }
  }

  return (
    <details className="card stack">
      <summary><strong>Time limit</strong> <span className="muted">({timeLimitText(view.minutes)})</span></summary>
      <FloatingInput id="time-limit" label={`Minutes each student has (${MIN_MINUTES} to ${MAX_MINUTES}; leave empty for none)`}
                     type="number" inputMode="numeric" min={MIN_MINUTES} max={MAX_MINUTES} value={text}
                     onChange={(e) => { setText(e.target.value); setSaved(false); }} />
      <p className="hint">The clock starts when a student starts. When it runs out, their answers are handed in.</p>
      {(bad || problem) && <p className="field-error" role="alert">{bad ?? problem}</p>}
      {saved && <p className="hint" role="status">Saved.</p>}
      <div className="row"><button type="button" className="btn btn-primary" disabled={bad !== null} onClick={() => void save()}>Save</button></div>
    </details>
  );
}
