"use client";

import { useId, useState } from "react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { PRACTICE_MAX_STANDARDS, PracticeMade, TEST_SIZES, testLine } from "@/lib/standardSets";
import { useSay } from "@/lib/say";
import { TEST_MINUTES } from "@/lib/timeLimit";

/**
 * Gap 33: a practice test. The teacher picks standards and a size; the class gets a test-mode assessment (handed in at the
 * end, nothing marked on screen) drawn from the questions tagged with them, in each student's own order.
 */
export function PracticeTestMaker({ classCode, standards }: { classCode: string; standards: string[] }) {
  const say = useSay();
  const id = useId();
  const [chosen, setChosen] = useState<string[]>([]);
  const [count, setCount] = useState<number>(20);
  // Part run P2: a time limit in minutes, or 0 for none.
  const [minutes, setMinutes] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<PracticeMade | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (standards.length === 0) return null;

  function toggle(code: string) {
    setMade(null);
    setChosen((c) => c.includes(code) ? c.filter((x) => x !== code) : [...c, code]);
  }

  async function make() {
    setBusy(true);
    setError(null);
    setMade(null);
    try {
      setMade(await api<PracticeMade>("/api/v1/reports/classes/" + encodeURIComponent(classCode) + "/practice-test",
        { method: "POST", body: { standards: chosen, count, minutes: minutes || null } }));
      setChosen([]);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not make the test. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const full = chosen.length >= PRACTICE_MAX_STANDARDS;
  return (
    <section className="card stack" aria-labelledby={id}>
      <h3 id={id}>{say("Practice test")}</h3>
      <p className="muted">{say("Choose up to {practice_max_standards} standards and a length. The whole class gets a test drawn from the questions tagged with them, in their own order. It is handed in at the end and shows no right or wrong on screen, like a real test.", { practice_max_standards: PRACTICE_MAX_STANDARDS })}</p>
      <fieldset className="practice-choices">
        <legend className="sr-only">{say("Standards to test")}</legend>
        {standards.map((code) => (
          <label key={code} className="check">
            <input type="checkbox" checked={chosen.includes(code)} disabled={!chosen.includes(code) && full} onChange={() => toggle(code)} />
            <span><strong>{code}</strong></span>
          </label>
        ))}
      </fieldset>
      <FloatingSelect id={id + "-n"} label={say("Questions")} value={count} onChange={(e) => setCount(Number(e.target.value))}>
        {TEST_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
      </FloatingSelect>
      <FloatingSelect id={id + "-t"} label={say("Time limit")} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
        <option value={0}>{say("No time limit")}</option>
        {TEST_MINUTES.map((m) => <option key={m} value={m}>{say("{m} minutes", { m })}</option>)}
      </FloatingSelect>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {made && <div className="alert alert-success" role="status">{say.known(testLine(made))}</div>}
      <div className="row">
        <button type="button" className="btn btn-primary" disabled={busy || chosen.length === 0} onClick={() => void make()}>
          {busy ? say("Making the test…") : say("Make a practice test")}
        </button>
      </div>
    </section>
  );
}
