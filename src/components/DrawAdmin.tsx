"use client";

import { useCallback, useEffect, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { drawCount, drawProblem, drawText } from "@/lib/draw";

interface View { count: number | null; total: number }

/**
 * Gap 27: a rotating set. The teacher gives each student a random few of the quiz's questions, a different few each
 * attempt, so neighbours do not match and a retry is not the same test. It applies to attempts that start after it is saved.
 */
export function DrawAdmin({ assignmentId }: { assignmentId: string }) {
  const say = useSay();
  const [view, setView] = useState<View | null>(null);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const path = "/api/v1/assignments/" + assignmentId + "/draw";

  const load = useCallback(() => {
    api<View>(path).then((v) => { setView(v); setText(v.count == null ? "" : String(v.count)); })
      .catch((e: unknown) => setProblem(e instanceof ApiError ? e.message : "Quiz could not load this setting."));
  }, [path]);
  useEffect(load, [load]);

  if (!view || view.total < 2) return null;
  const bad = drawProblem(text, view.total);

  async function save() {
    if (!view) return;
    setProblem(null);
    setSaved(false);
    try {
      await api(path, { method: "PUT", body: { count: drawCount(text, view.total) } });
      setSaved(true);
      load();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quiz could not save that. Try again.");
    }
  }

  return (
    <details className="card stack">
      <summary><strong>{say("Rotating question sets")}</strong> <span className="muted">({say.known(drawText(view.count, view.total))})</span></summary>
      <FloatingInput id="draw-count" label={say("Questions each student answers (leave empty for all {total})", { total: view.total })}
                     type="number" inputMode="numeric" min={1} max={view.total} value={text}
                     onChange={(e) => { setText(e.target.value); setSaved(false); }} />
      <p className="hint">{say("Each attempt is dealt a different random few. It applies to attempts that start after you save.")}</p>
      {(bad || problem) && <p className="field-error" role="alert">{say.known(bad) ?? say.known(problem)}</p>}
      {saved && <p className="hint" role="status">{say("Saved.")}</p>}
      <div className="row"><button type="button" className="btn btn-primary" disabled={bad !== null} onClick={() => void save()}>{say("Save")}</button></div>
    </details>
  );
}
