"use client";

import { useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { AssignmentSummary, fromLocalInput, toLocalInput } from "@/lib/assignments";

/**
 * "Change the schedule" on an assignment's results page (gap 2): when it opens (only before it has), when it is due
 * (empty for no due date), and whether late work is taken after that. Saving a closed assignment's schedule opens it
 * again, which is how a teacher gives more time.
 */
export function ScheduleBox({ a, onSaved }: { a: AssignmentSummary; onSaved: (a: AssignmentSummary) => void }) {
  const opened = !a.opensAt || new Date(a.opensAt) <= new Date();
  const [opens, setOpens] = useState(opened ? "" : toLocalInput(a.opensAt));
  const [due, setDue] = useState(toLocalInput(a.dueAt));
  const [allowLate, setAllowLate] = useState(!!a.allowLate);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved(await api<AssignmentSummary>("/api/v1/assignments/" + a.assignmentId + "/schedule", {
        method: "POST",
        // The pickers give the teacher's own local time; the API wants instants.
        body: { opensAt: opened ? null : fromLocalInput(opens), dueAt: fromLocalInput(due), allowLate: !!due && allowLate },
      }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quizplayo could not save the schedule. Please try again.");
    }
    setBusy(false);
  }

  return (
    <details className="card schedule-box">
      <summary>{a.closedAt ? "Open it again" : "Change the schedule"}</summary>
      <form className="stack" onSubmit={save} style={{ marginTop: 12 }}>
        {a.closedAt && <p className="muted" style={{ margin: 0 }}>Saving a schedule opens the assignment again.</p>}
        <div className="row" style={{ gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
          <div className="field">
            <FloatingInput id="schedule-opens" label="Opens" type="datetime-local" value={opens} disabled={opened}
                           floated aria-describedby="schedule-opens-hint" onChange={(e) => setOpens(e.target.value)} />
            <p className="hint" id="schedule-opens-hint" style={{ margin: "4px 0 0" }}>
              {opened ? "Already open, so this stays." : "Leave empty to open it now."}
            </p>
          </div>
          <div className="field">
            <FloatingInput id="schedule-due" label="Due" type="datetime-local" value={due} floated
                           aria-describedby="schedule-due-hint" onChange={(e) => setDue(e.target.value)} />
            <p className="hint" id="schedule-due-hint" style={{ margin: "4px 0 0" }}>Leave empty for no due date.</p>
          </div>
        </div>
        <label className="check">
          <input type="checkbox" checked={!!due && allowLate} disabled={!due} onChange={(e) => setAllowLate(e.target.checked)}
                 aria-describedby="schedule-late-hint" />
          <span>Accept late work</span>
        </label>
        <p className="hint" id="schedule-late-hint" style={{ margin: 0 }}>
          After the due time students can still start and finish. Their work shows as late.
        </p>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        <div className="row">
          <button type="submit" className="btn btn-secondary" disabled={busy}>{busy ? "Saving…" : "Save schedule"}</button>
        </div>
      </form>
    </details>
  );
}
