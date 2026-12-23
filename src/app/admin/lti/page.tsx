"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FloatingInput, FloatingTextarea } from "@/components/ui/FloatingField";
import { Check, Copy, Link2 } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { ScoreDelivery } from "@/components/ScoreDelivery";
import { api, ApiError } from "@/lib/api";
import { registrationStatus, savedNotice, type RegistrationStatus } from "@/lib/lti";
import { isIndependent, isSchoolAdmin, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { pageTag } from "@/lib/pageTag";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";

interface Platform {
  platformId: string;
  name: string;
  issuer: string;
  clientId: string;
  deploymentIds: string[];
  authLoginUrl: string;
  authTokenUrl: string;
  tokenAudience: string | null;
  keysetUrl: string;
  enabled: boolean;
  updatedAt: string;
  /** O4: the IS Quiz platform team approves a registration before it is used. */
  status: RegistrationStatus;
  /** The platform team's reason, when it was rejected. */
  reviewNote: string | null;
  reviewedAt: string | null;
}

interface Settings {
  platform: Platform | null;
  /** What the school admin copies into the LMS's tool registration. */
  forTheLms: { loginUrl: string; launchUrl: string; deepLinkUrl: string; jwksUrl: string; domain: string };
}

interface Course {
  classGroupId: string;
  classCode: string;
  className: string;
  title: string;
  hasClassList: boolean;
  lastSyncAt: string | null;
  /** JSON text, e.g. {"ok":true,"members":3,"added":1,"left":0,"at":"…"}, or null before the first sync. */
  lastSyncResult: string | null;
  members: number;
}

interface SyncResult {
  ok?: boolean;
  members?: number;
  added?: number;
  left?: number;
  error?: string;
  message?: string;
}

interface Form {
  name: string;
  issuer: string;
  clientId: string;
  deploymentIds: string;
  authLoginUrl: string;
  authTokenUrl: string;
  tokenAudience: string;
  keysetUrl: string;
}

const EMPTY: Form = { name: "", issuer: "", clientId: "", deploymentIds: "", authLoginUrl: "", authTokenUrl: "", tokenAudience: "", keysetUrl: "" };

export default function LtiPage() {
  return (
    <AppFrame>
      <Lti />
    </AppFrame>
  );
}

/**
 * The school admin connects the school's LMS (Canvas, Moodle, Schoology, Brightspace…) with LTI 1.3: IS Quiz's
 * addresses to register in the LMS, the values the LMS gives back, the on/off switch, the courses linked to classes
 * (with "Sync class list"), and the scores on their way to the LMS gradebook.
 */
function Lti() {
  const say = useSay();
  const me = useMe();
  const allowed = isSchoolAdmin(me) && !isIndependent(me);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [form, setForm] = useState<Form>(EMPTY);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function show(s: Settings) {
    setSettings(s);
    const p = s.platform;
    if (p) {
      setForm({
        name: p.name, issuer: p.issuer, clientId: p.clientId, deploymentIds: p.deploymentIds.join("\n"),
        authLoginUrl: p.authLoginUrl, authTokenUrl: p.authTokenUrl, tokenAudience: p.tokenAudience ?? "", keysetUrl: p.keysetUrl,
      });
    }
  }

  useEffect(() => {
    if (!allowed) return;
    api<Settings>("/api/v1/admin/lti").then(show)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your LMS settings."));
  }, [allowed]);

  async function run(step: string, path: string, method: string, body: unknown, done: string | ((s: Settings) => string)) {
    setBusy(step);
    setError(null);
    setNotice(null);
    try {
      const saved = await api<Settings>(path, { method, body });
      show(saved);
      setNotice(typeof done === "string" ? done : done(saved));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That did not work. Please try again.");
    }
    setBusy(null);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    const deploymentIds = form.deploymentIds.split(/\r?\n/).map((d) => d.trim()).filter(Boolean);
    if (deploymentIds.length < 1 || deploymentIds.length > 20) {
      setNotice(null);
      setError("Give between 1 and 20 deployment IDs, one per line.");
      return;
    }
    run("save", "/api/v1/admin/lti", "PUT", {
      name: form.name.trim(), issuer: form.issuer.trim(), clientId: form.clientId.trim(), deploymentIds,
      authLoginUrl: form.authLoginUrl.trim(), authTokenUrl: form.authTokenUrl.trim(),
      tokenAudience: form.tokenAudience.trim() || null, keysetUrl: form.keysetUrl.trim(),
    }, (saved) => savedNotice(settings?.platform?.status, saved.platform?.status));
  }

  if (!allowed) {
    return <div className="alert alert-danger">{say("Only a school's IS Quiz admins can connect its LMS.")}</div>;
  }
  if (!settings) return error ? <div className="alert alert-danger" role="alert">{say.known(error)}</div> : <LoadingState rows={5} label={say("Loading your LMS settings")} />;
  const p = settings.platform;
  const t = settings.forTheLms;
  const review = p ? registrationStatus(p.status, p.reviewNote) : null;
  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  const urlInput = { type: "url", autoCapitalize: "off", autoCorrect: "off", spellCheck: false } as const;
  const idInput = { type: "text", autoCapitalize: "off", autoCorrect: "off", spellCheck: false } as const;

  return (
    <div className="stack adm-page">
      <PageHeader title={say("Your LMS")}
                  description={say("Optional. Connect your school's LMS with LTI 1.3, and teachers add IS Quiz quizzes to their courses: students open them from the course, signed in, and their scores go to the LMS gradebook.")}
                  action={p && review && (
                    <span className="adm-header-actions">
                      <span className={"chip chip-" + review.tone}>{say.known(review.label)}</span>
                      <span className={"chip " + (p.enabled ? "chip-ok" : "chip-warn")}>{p.enabled ? say("Switched on") : say("Switched off")}</span>
                    </span>
                  )} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {notice && <div className="alert alert-success" role="status">{say.known(notice)}</div>}
      {p && review && (
        <section className={"alert " + (review.tone === "ok" ? "alert-success" : review.tone === "danger" ? "alert-danger" : "alert-warning")}
                 aria-labelledby="lti-review">
          <strong id="lti-review">{say.known(review.label)}</strong>
          <p className="adm-alert-line">{say.known(review.message)}</p>
          {p.status === "APPROVED" && p.reviewedAt && (
            <p className="hint adm-alert-line">{say("Approved")}{" "}<time dateTime={p.reviewedAt}>{new Date(p.reviewedAt).toLocaleDateString(pageTag())}</time>
            </p>
          )}
        </section>
      )}

      <section className="card stack" aria-labelledby="lti-for-lms">
        <h2 id="lti-for-lms" className="adm-num-heading"><StepNumber n={1} />{say("Values for your LMS")}</h2>
        <p className="muted">{say("Add IS Quiz to your LMS as an LTI 1.3 tool (in some LMSs, a “developer key” or “external tool”) with these values.")}</p>
        <ul className="copy-list">
          <CopyValue label={say("Login (OIDC initiation) address")} value={t.loginUrl} />
          <CopyValue label={say("Launch (redirect / target link) address")} value={t.launchUrl} />
          <CopyValue label={say("Deep linking address")} value={t.deepLinkUrl} />
          <CopyValue label={say("Public key set (JWKS) address")} value={t.jwksUrl} />
          <CopyValue label={say("Domain")} value={t.domain} />
        </ul>
      </section>

      <form className="card stack" onSubmit={save} aria-labelledby="lti-about">
        <h2 id="lti-about" className="adm-num-heading"><StepNumber n={2} />{say("Tell IS Quiz about your LMS")}</h2>
        <p className="muted">{say("Your LMS shows these after you add the tool. The IS Quiz platform team approves them before they are used.")}</p>
        <div className="form-grid">
          <FloatingInput id="lti-name" label={say("Name")} type="text" required maxLength={120} value={form.name} onChange={set("name")} />
          <FloatingInput id="lti-issuer" label={say("Issuer (platform ID)")} type="text" required maxLength={300} value={form.issuer}
                         onChange={set("issuer")} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          <FloatingInput id="lti-client" label={say("Client ID")} type="text" required maxLength={200} value={form.clientId}
                         onChange={set("clientId")} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          <div className="field">
            <p className="hint adm-hint-above" id="lti-deployments-hint">{say("One per line, 1 to 20.")}</p>
            <FloatingTextarea id="lti-deployments" label={say("Deployment IDs")} rows={3} required spellCheck={false}
                              autoCapitalize="off" autoCorrect="off" aria-describedby="lti-deployments-hint"
                              value={form.deploymentIds} onChange={set("deploymentIds")} />
          </div>
          <div className="wide">
            <FloatingInput id="lti-login" label={say("OIDC authorization (login) address")} type="url" required
                           value={form.authLoginUrl} onChange={set("authLoginUrl")}
                           autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          </div>
          <div className="wide">
            <FloatingInput id="lti-token" label={say("Token address")} type="url" required value={form.authTokenUrl}
                           onChange={set("authTokenUrl")} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          </div>
          <div className="wide">
            <p className="hint adm-hint-above" id="lti-audience-hint">{say("Only if your LMS names one. Otherwise leave it empty.")}</p>
            <FloatingInput id="lti-audience" label={say("Token audience (optional)")} type="text" value={form.tokenAudience}
                           onChange={set("tokenAudience")} aria-describedby="lti-audience-hint"
                           autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          </div>
          <div className="wide">
            <FloatingInput id="lti-keyset" label={say("Key set (JWKS) address")} type="url" required value={form.keysetUrl}
                           onChange={set("keysetUrl")} autoCapitalize="off" autoCorrect="off" spellCheck={false} />
          </div>
        </div>
        <div className="row">
          <button className="btn btn-primary" type="submit" disabled={busy !== null}>{busy === "save" ? say("Saving…") : say("Save")}</button>
          {p && <span className="muted">{say("Last saved")}{" "}<time dateTime={p.updatedAt}>{new Date(p.updatedAt).toLocaleString(pageTag())}</time></span>}
        </div>
      </form>

      {p && (
        <section className="card stack" aria-labelledby="lti-switch">
          <h2 id="lti-switch" className="adm-num-heading"><StepNumber n={3} />{say("Switch it on")}</h2>
          <p>
            {p.enabled && p.status !== "APPROVED"
              ? say("Switched on, and it starts working once the IS Quiz platform team approves it.")
              : p.enabled
                ? say("Switched on: teachers can add IS Quiz to their courses, and students open it from the course.")
                : say("Switched off: opening IS Quiz from your LMS shows a message instead. Switch it on once the values above are saved in both places.")}
          </p>
          <div className="row">
            <button className={p.enabled ? "btn btn-light" : "btn btn-primary"} type="button" disabled={busy !== null}
                    onClick={() => run("enable", "/api/v1/admin/lti/enable", "POST", { enabled: !p.enabled },
                      p.enabled ? "Switched off: opening IS Quiz from your LMS no longer signs anyone in."
                        : p.status === "APPROVED" ? "Switched on: teachers can add IS Quiz to their courses."
                          : "Switched on. It starts working once the IS Quiz platform team approves it.")}>
              {busy === "enable" ? say("Saving…") : p.enabled ? say("Switch off") : say("Switch on")}
            </button>
          </div>
        </section>
      )}

      {p && <LinkedCourses />}

      {p && (
        <ScoreDelivery path="/api/v1/admin/lti/scores" title={say("Scores sent to your LMS gradebook")}
                       description={say("When a student finishes an IS Quiz assignment added to a course, IS Quiz sends the score to that course's gradebook. A score that fails is tried again a few times on its own.")} />
      )}

      <p className="muted">
        {say.parts("Your school has its own sign-in system instead? See {link}.", { link: <Link href="/admin/connected-system">{say("Your school's own system")}</Link> })}
      </p>
    </div>
  );
}

/** A setup step's number in front of its heading; screen readers hear "Step 1:". */
function StepNumber({ n }: { n: number }) {
  const say = useSay();
  return <><span className="adm-num" aria-hidden="true">{n}</span><span className="sr-only">{say("Step {n}:", { n })}{" "}</span></>;
}

/** One value the admin copies into the LMS, with its own Copy button. */
function CopyValue({ label, value }: { label: string; value: string }) {
  const say = useSay();
  const [copied, setCopied] = useState<boolean | null>(null);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <li>
      <span className="copy-label">{say.known(label)}</span>
      <span className="copy-value">
        <code>{value}</code>
        <button type="button" className="btn btn-light btn-sm" onClick={copy}>
          {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
          {copied ? say("Copied") : say("Copy")}<span className="sr-only"> {say.known(label)}</span>
        </button>
      </span>
      <span className="sr-only" aria-live="polite">{copied ? say("{label} copied", { label: say.known(label) }) : ""}</span>
      {copied === false && <span className="hint">{say("Your browser didn't allow copying. Select the address and copy it yourself.")}</span>}
    </li>
  );
}

function parseResult(text: string | null): SyncResult | null {
  if (!text) return null;
  try {
    return JSON.parse(text) as SyncResult;
  } catch {
    return null;
  }
}

function resultText(r: SyncResult): string {
  if (r.ok === false) return r.message ?? r.error ?? "The last sync did not work.";
  return `${r.members ?? 0} in the class list, ${r.added ?? 0} added, ${r.left ?? 0} left`;
}

/** Courses linked to IS Quiz classes, each with "Sync class list" (from the LMS's names and roles service). */
function LinkedCourses() {
  const say = useSay();
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Course[]>("/api/v1/admin/lti/courses").then(setCourses)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the linked courses."));
  }, []);
  useEffect(load, [load]);

  async function sync(c: Course) {
    setBusy(c.classGroupId);
    setError(null);
    setNotice(null);
    try {
      const r = await api<{ members: number; added: number; left: number }>(
        `/api/v1/lti/classes/${encodeURIComponent(c.classGroupId)}/sync`, { method: "POST" });
      setNotice(say("{className}: {members} in the class list, {added} added, {left} left", { className: c.className, members: r.members, added: r.added, left: r.left }));
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not sync this class list.");
    }
    setBusy(null);
  }

  return (
    <section className="card stack" aria-labelledby="lti-courses">
      <h2 id="lti-courses">{say("Linked courses")}</h2>
      <p className="muted">{say("A course is linked to an IS Quiz class the first time someone opens IS Quiz from it. Its class list is copied from the LMS then; sync it again after students join or leave.")}</p>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {notice && <div className="alert alert-success" role="status">{say.known(notice)}</div>}
      {!courses && !error && <LoadingState rows={3} label={say("Loading the linked courses")} />}
      {courses && courses.length === 0 && (
        <EmptyState icon={Link2} title={say("No linked courses yet")}>{say("Once a teacher opens IS Quiz from a course, it shows here.")}</EmptyState>
      )}
      {courses && courses.length > 0 && (
        <ul className="lti-courses">
          {courses.map((c) => {
            const last = parseResult(c.lastSyncResult);
            return (
              <li key={c.classGroupId}>
                <div>
                  <strong>{c.title || c.className}</strong>
                  <div className="muted">{say("Class {className}", { className: c.className })}{c.classCode ? ` (${c.classCode})` : ""} · {c.members === 1 ? say("1 member") : say("{n} members", { n: c.members })}
                  </div>
                  {c.hasClassList ? (
                    <div className="muted">
                      {c.lastSyncAt
                        ? <>{say("Last sync")}{" "}<time dateTime={c.lastSyncAt}>{new Date(c.lastSyncAt).toLocaleString(pageTag())}</time>{last ? ": " + say.known(resultText(last)) : ""}</>
                        : say("Not synced yet")}
                    </div>
                  ) : (
                    <div className="muted">{say("This course's LMS doesn't share its class list with IS Quiz.")}</div>
                  )}
                </div>
                {c.hasClassList && (
                  <button type="button" className="btn btn-light" disabled={busy !== null} onClick={() => sync(c)}>
                    {busy === c.classGroupId ? say("Syncing…") : say("Sync class list")}<span className="sr-only"> {c.title || c.className}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
