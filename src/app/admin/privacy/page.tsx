"use client";

import Link from "next/link";
import { useEffect, useId, useState, type FormEvent } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { pageTag } from "@/lib/pageTag";
import { AdminPrivacy, Periods, publicPrivacyPath, readPeriod, shortDate } from "@/lib/privacy";
import { useSay } from "@/lib/say";
import { DpaText, PrivacyStatement } from "@/components/PrivacyStatement";

export default function PrivacyRoute() {
  return (
    <AppFrame>
      <Privacy />
    </AppFrame>
  );
}

/**
 * Privacy (differentiators-wave1-plan.md, F8a and F8b): how long Quiz keeps each kind of data at this school (a
 * school may shorten a period, never lengthen it), the school's privacy page written from its real settings, the
 * switch that makes it public, and the data processing agreement. A student's own data is downloaded or erased from
 * People.
 */
function Privacy() {
  const say = useSay();
  const me = useMe();
  const [periods, setPeriods] = useState<Periods | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<AdminPrivacy | null>(null);
  const [viewError, setViewError] = useState<string | null>(null);

  useEffect(() => {
    api<Periods>("/api/v1/admin/retention").then(setPeriods)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load how long data is kept."));
    api<AdminPrivacy>("/api/v1/admin/privacy").then(setView)
      .catch((e: unknown) => setViewError(e instanceof ApiError ? e.message : "Quiz could not load your privacy page."));
  }, []);

  // The page's "How long it is kept" follows the periods, so it is read again after they change.
  function periodsSaved(p: Periods) {
    setPeriods(p);
    api<AdminPrivacy>("/api/v1/admin/privacy").then(setView).catch(() => undefined);
  }

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">{say("Privacy settings are for your school's Quiz admins.")}</div>;
  }
  return (
    <div className="stack">
      <PageHeader title={say("Privacy")} description={say("How long Quiz keeps your students' data, your school's privacy page, and the data processing agreement.")} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {!periods && !error && <LoadingState rows={3} label={say("Loading how long data is kept")} />}
      {periods && <RetentionForm periods={periods} onSaved={periodsSaved} />}
      <section className="card stack" aria-labelledby="one-student">
        <h2 id="one-student">{say("One student's data")}</h2>
        <p>{say.parts("In {link}, open a student's {dots} menu:", { link: <Link href="/admin/people">{say("People")}</Link>, dots: <strong>⋯</strong> })}</p>
        <ul>
          <li>{say.parts("{action} gives you a zip file of everything kept about that student, and nothing about anyone else.", { action: <strong>{say("Download data")}</strong> })}</li>
          <li>
            {say.parts("{action} archives the student at once and erases them for good after {n} days. Until then you can cancel it. Class totals stay, without them.", { action: <strong>{say("Erase")}</strong>, n: periods?.eraseAfterDays ?? 7 })}
          </li>
        </ul>
      </section>
      {viewError && <div className="alert alert-danger" role="alert">{say.known(viewError)}</div>}
      {!view && !viewError && <LoadingState rows={4} label={say("Loading your privacy page")} />}
      {view && (
        <>
          <PageSettings view={view} onSaved={setView} />
          <section className="stack" aria-label={say("Your privacy page")}>
            <PrivacyStatement page={view.page} inPage>
              <div className="row no-print">
                <button type="button" className="btn btn-light" onClick={() => window.print()}>{say("Print")}</button>
              </div>
            </PrivacyStatement>
          </section>
          <AgreementCard view={view} onAccepted={setView} />
        </>
      )}
    </div>
  );
}

/** Who parents ask, and whether the page is public at /s/<code>/privacy. */
function PageSettings({ view, onSaved }: { view: AdminPrivacy; onSaved: (v: AdminPrivacy) => void }) {
  const say = useSay();
  const id = useId();
  const s = view.settings;
  const [publicPage, setPublicPage] = useState(s.publicPage);
  const [name, setName] = useState(s.contactName ?? "");
  const [email, setEmail] = useState(s.contactEmail ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const path = publicPrivacyPath(s.schoolCode);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const saved = await api<AdminPrivacy>("/api/v1/admin/privacy/settings", {
        method: "PUT", body: { publicPage, contactName: name, contactEmail: email },
      });
      onSaved(saved);
      setPublicPage(saved.settings.publicPage);
      setName(saved.settings.contactName ?? "");
      setEmail(saved.settings.contactEmail ?? "");
      toast(saved.settings.publicPage ? say("Saved. Your privacy page is public.") : say("Saved. Your privacy page is not public."));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quiz could not save the privacy page settings. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card stack" aria-labelledby={id} onSubmit={save} noValidate>
      <h2 id={id}>{say("Your privacy page")}</h2>
      <p className="muted">{say("Quiz writes this page from your school's real settings, so it changes when they do. Parents can read it once you make it public.")}</p>
      <FloatingInput id={id + "name"} label={say("Data-protection contact")} type="text" value={name} maxLength={120}
                     autoComplete="off" onChange={(e) => setName(e.target.value)} />
      <FloatingInput id={id + "email"} label={say("Contact's email address")} type="email" value={email} maxLength={254}
                     autoComplete="off" onChange={(e) => setEmail(e.target.value)} />
      <label className="switch-row">
        <input type="checkbox" checked={publicPage} onChange={(e) => setPublicPage(e.target.checked)} />
        <span>
          <strong>{say("Make the page public")}</strong>
          <span className="muted">{" "}{say("Anyone with the link can read it. It names no student.")}</span>
        </span>
      </label>
      {s.publicPage && (
        <p>{say.parts("Public at {link}", { link: <Link className="privacy-link" href={path} target="_blank">{path}</Link> })}</p>
      )}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? say("Saving…") : say("Save")}</button>
      </div>
    </form>
  );
}

/** The data processing agreement: read it, and accept the current version (not while it is a draft). */
function AgreementCard({ view, onAccepted }: { view: AdminPrivacy; onAccepted: (v: AdminPrivacy) => void }) {
  const say = useSay();
  const id = useId();
  const a = view.agreement;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      onAccepted(await api<AdminPrivacy>("/api/v1/admin/privacy/agreement/accept", { method: "POST", body: { version: a.version } }));
      toast(say("Accepted. Thank you."));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quiz could not record your acceptance. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-labelledby={id}>
      <h2 id={id}>{say("Data processing agreement")}</h2>
      {a.draft && (
        <div className="alert alert-warning">{say("This is a draft outline, not the agreement. You can read it now; you can accept it once the final version is ready.")}</div>
      )}
      <DpaText text={a.text} labelledBy={id} />
      <p className="muted">{say("Version {version}", { version: a.version })}</p>
      {a.accepted ? (
        <p>{say("Accepted by {by} on {at}.", { by: a.accepted.by, at: shortDate(a.accepted.at, pageTag()) })}</p>
      ) : !a.draft && (
        <div className="row">
          <button type="button" className="btn btn-primary" disabled={busy} onClick={accept}>
            {busy ? say("Accepting…") : say("Accept for my school")}
          </button>
        </div>
      )}
      {a.earlier.length > 0 && (
        <p className="muted">{say("Earlier:")}{" "}{a.earlier.map((e) => say("version {version}, accepted by {by} on {at}", { version: e.version, by: e.by, at: shortDate(e.at, pageTag()) })).join("; ")}.
        </p>
      )}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
    </section>
  );
}

function RetentionForm({ periods, onSaved }: { periods: Periods; onSaved: (p: Periods) => void }) {
  const say = useSay();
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
      toast(say("Saved. The shorter periods apply from tonight."));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Quiz could not save the periods. Try again.");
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
      <h2 id={id}>{say("How long data is kept")}</h2>
      <p className="muted">{say("You can make each period shorter than Quiz's, never longer. Leave a box empty to keep Quiz's period.")}</p>
      {rows.map((r) => (
        <div className="field" key={r.key}>
          <label htmlFor={id + r.key}>{say.known(r.label)}</label>
          <div className="row">
            <input id={id + r.key} type="number" inputMode="numeric" min={1} max={r.max} step={1} value={r.value}
                   placeholder={String(r.max)} onChange={(e) => r.set(e.target.value)} className="input-short"
                   aria-invalid={!!problems[r.key]} aria-describedby={id + r.key + "-hint"} />
            <span>{r.unit === "days" ? say("days (at most {n})", { n: r.max }) : say("months (at most {n})", { n: r.max })}</span>
          </div>
          <p className={problems[r.key] ? "hint hint-danger" : "hint"} id={id + r.key + "-hint"} role={problems[r.key] ? "alert" : undefined}>
            {say.known(problems[r.key]) ?? say.known(r.hint) + " " + (r.unit === "days" ? say("Now: {n} days.", { n: r.now }) : say("Now: {n} months.", { n: r.now }))}
          </p>
        </div>
      ))}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? say("Saving…") : say("Save")}</button>
      </div>
    </form>
  );
}
