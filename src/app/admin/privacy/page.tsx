"use client";

import Link from "next/link";
import { useEffect, useId, useState, type FormEvent } from "react";
import { AppFrame } from "@/components/AppFrame";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { Periods, readPeriod } from "@/lib/privacy";

export default function PrivacyRoute() {
  return (
    <AppFrame>
      <Privacy />
    </AppFrame>
  );
}

/**
 * Privacy (differentiators-wave1-plan.md, F8a; the privacy page itself comes in step 7): how long Quizplayo keeps each
 * kind of data at this school. A school may shorten a period, never lengthen it. A student's own data is downloaded or
 * erased from People.
 */
function Privacy() {
  const me = useMe();
  const [periods, setPeriods] = useState<Periods | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Periods>("/api/v1/admin/retention").then(setPeriods)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load how long data is kept."));
  }, []);

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">Privacy settings are for your school&apos;s Quizplayo admins.</div>;
  }
  return (
    <div className="stack">
      <PageHeader title="Privacy" description="How long Quizplayo keeps your students' data, and how to download or erase one student's data." />
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {!periods && !error && <LoadingState rows={3} label="Loading how long data is kept" />}
      {periods && <RetentionForm periods={periods} onSaved={setPeriods} />}
      <section className="card stack" aria-labelledby="one-student">
        <h2 id="one-student">One student&apos;s data</h2>
        <p>In <Link href="/admin/people">People</Link>, open a student&apos;s <strong>⋯</strong> menu:</p>
        <ul>
          <li><strong>Download data</strong> gives you a zip file of everything kept about that student, and nothing about anyone else.</li>
          <li>
            <strong>Erase</strong> archives the student at once and erases them for good
            after {periods?.eraseAfterDays ?? 7} days. Until then you can cancel it. Class totals stay, without them.
          </li>
        </ul>
      </section>
    </div>
  );
}

function RetentionForm({ periods, onSaved }: { periods: Periods; onSaved: (p: Periods) => void }) {
  const id = useId();
  const [ip, setIp] = useState(periods.ipDays?.toString() ?? "");
  const [activity, setActivity] = useState(periods.activityMonths?.toString() ?? "");
  const [ai, setAi] = useState(periods.aiDraftMonths?.toString() ?? "");
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    const read = {
      ipDays: readPeriod(ip, periods.productIpDays, "days"),
      activityMonths: readPeriod(activity, periods.productActivityMonths, "months"),
      aiDraftMonths: readPeriod(ai, periods.productAiDraftMonths, "months"),
    };
    const found: Record<string, string> = {};
    for (const [k, v] of Object.entries(read)) if ("error" in v) found[k] = v.error;
    setProblems(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    setError(null);
    try {
      const body = Object.fromEntries(Object.entries(read).map(([k, v]) => [k, "value" in v ? v.value : null]));
      const saved = await api<Periods>("/api/v1/admin/retention", { method: "PUT", body });
      onSaved(saved);
      toast("Saved. The shorter periods apply from tonight.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quizplayo could not save the periods. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const rows: { key: string; label: string; hint: string; value: string; set: (v: string) => void; max: number; unit: string; now: number }[] = [
    { key: "ipDays", label: "Full internet addresses", unit: "days", value: ip, set: setIp, max: periods.productIpDays, now: periods.effectiveIpDays,
      hint: "After this, only the city stays with sign-ins and answers." },
    { key: "activityMonths", label: "Activity (sign-ins, joins, answers as they happen)", unit: "months", value: activity, set: setActivity,
      max: periods.productActivityMonths, now: periods.effectiveActivityMonths,
      hint: "Results and reports are not activity: they stay while the student is at your school." },
    { key: "aiDraftMonths", label: "AI Studio drafts", unit: "months", value: ai, set: setAi, max: periods.productAiDraftMonths,
      now: periods.effectiveAiDraftMonths, hint: "Questions you published stay. The cost of each draft stays for your AI use report." },
  ];
  return (
    <form className="card stack" aria-labelledby={id} onSubmit={save} noValidate>
      <h2 id={id}>How long data is kept</h2>
      <p className="muted">You can make each period shorter than Quizplayo&apos;s, never longer. Leave a box empty to keep Quizplayo&apos;s period.</p>
      {rows.map((r) => (
        <div className="field" key={r.key}>
          <label htmlFor={id + r.key}>{r.label}</label>
          <div className="row">
            <input id={id + r.key} type="number" inputMode="numeric" min={1} max={r.max} step={1} value={r.value}
                   placeholder={String(r.max)} onChange={(e) => r.set(e.target.value)} className="input-short"
                   aria-invalid={!!problems[r.key]} aria-describedby={id + r.key + "-hint"} />
            <span>{r.unit} (at most {r.max})</span>
          </div>
          <p className={problems[r.key] ? "hint hint-danger" : "hint"} id={id + r.key + "-hint"} role={problems[r.key] ? "alert" : undefined}>
            {problems[r.key] ?? `${r.hint} Now: ${r.now} ${r.unit}.`}
          </p>
        </div>
      ))}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
      </div>
    </form>
  );
}
