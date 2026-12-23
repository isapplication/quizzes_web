"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import { type Adjustment, adjustmentSummary, EXTRA_TIME_CHOICES } from "@/lib/adjustments";

/**
 * The teacher's card on a student's report: extra time, fewer choices, read aloud and a hidden timer in live games.
 * Part run P22: the extra time also lengthens the student's clock on a timed test (hand-in with a time limit).
 * Only this student's teachers and the school's admins see it; no reason is asked for or stored.
 */
export function AdjustmentsCard({ studentId, name }: { studentId: string; name: string }) {
  const say = useSay();
  const [saved, setSaved] = useState<Adjustment | null>(null);
  const [draft, setDraft] = useState<Adjustment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    api<Adjustment>(`/api/v1/students/${studentId}/adjustment`)
      .then((a) => { setSaved(a); setDraft(a); })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "The adjustments could not load. Please try again."));
  }, [studentId]);

  if (!draft || !saved) {
    return error ? <section className="card"><p role="alert">{say.known(error)}</p></section> : null;
  }
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);

  async function save() {
    if (!draft) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const a = await api<Adjustment>(`/api/v1/students/${studentId}/adjustment`, {
        method: "PUT",
        body: { extraTimePct: draft.extraTimePct, fewerChoices: draft.fewerChoices, readAloud: draft.readAloud, hideTimer: draft.hideTimer },
      });
      setSaved(a);
      setDraft(a);
      setStatus(say("Saved. It applies from the next game {name} joins.", { name }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The adjustments could not be saved. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack adjustments-card" aria-labelledby="st-adjust">
      <details>
        <summary>
          <h2 id="st-adjust" style={{ display: "inline" }}>{say("Live game adjustments")}</h2>{" "}
          <span className="muted">{say.known(adjustmentSummary(saved))}</span>
        </summary>
        <div className="stack" style={{ marginBlockStart: 12 }}>
          <p className="muted" style={{ margin: 0 }}>{say("Only {name}'s device changes. Classmates and the classroom screen never see who has an adjustment, and no reason is stored.", { name })}</p>
          {!draft.schoolOn && (
            <p className="chip chip-warn" role="note">{say("Your school has adjustments switched off, so these wait until a school admin switches them on.")}</p>
          )}
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <label htmlFor="adj-extra" style={{ fontWeight: 600 }}>{say("Extra time")}</label>
            <select id="adj-extra" value={draft.extraTimePct}
                    onChange={(e) => setDraft({ ...draft, extraTimePct: Number(e.target.value) })} aria-describedby="adj-extra-hint">
              {EXTRA_TIME_CHOICES.map((x) => <option key={x} value={x}>{x === 0 ? say("None") : `+${x}%`}</option>)}
            </select>
            <span id="adj-extra-hint" className="muted">{say("In live games the class waits for them; on a timed test their clock is longer by as much. It never costs points.")}</span>
          </div>
          <Check id="adj-fewer" label={say("Fewer choices")} hint={say("One wrong answer is taken away on questions with 4 or more answers.")}
                 checked={draft.fewerChoices} onChange={(v) => setDraft({ ...draft, fewerChoices: v })} />
          <Check id="adj-read" label={say("Read each question aloud")} hint={say("On their device, as each question opens.")}
                 checked={draft.readAloud} onChange={(v) => setDraft({ ...draft, readAloud: v })} />
          <Check id="adj-timer" label={say("Hide the timer")} hint={say("No countdown or ticking on their device.")}
                 checked={draft.hideTimer} onChange={(v) => setDraft({ ...draft, hideTimer: v })} />
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn" onClick={save} disabled={busy || !changed}>{busy ? say("Saving…") : say("Save adjustments")}</button>
            {status && <span role="status" className="muted">{say.known(status)}</span>}
          </div>
          {error && <p role="alert">{say.known(error)}</p>}
        </div>
      </details>
    </section>
  );
}

/**
 * One adjustment's checkbox: a short name from its label and the explanation as its description, so a screen reader
 * says "Fewer choices, checkbox" and then the detail.
 */
function Check({ id, label, hint, checked, onChange }: {
  id: string; label: string; hint: string; checked: boolean; onChange: (checked: boolean) => void;
}) {
  const say = useSay();
  return (
    <div className="check">
      <input id={id} type="checkbox" checked={checked} aria-describedby={id + "-hint"}
             onChange={(e) => onChange(e.target.checked)} />
      <span>
        <label htmlFor={id}>{say.known(label)}</label>{" "}
        <span id={id + "-hint"} className="muted">{say.known(hint)}</span>
      </span>
    </div>
  );
}
