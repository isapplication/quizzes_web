"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FloatingInput, FloatingTextarea } from "@/components/ui/FloatingField";
import { addressesFromBase, addressesFromParts, followsBase, isBaseOnly, partsFromAddresses, SCHOOL_PLACEHOLDER, type SystemParts } from "@/lib/connectedSystem";
import { Check, Copy } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { isIndependent, isSchoolAdmin, useMe } from "@/lib/me";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { ScoreDelivery } from "@/components/ScoreDelivery";

interface Settings {
  /** This school's id in IS Quiz: the school's system checks it in IS Quiz's requests. */
  schoolId: string;
  system: {
    issuer: string;
    publicKeyPem: string;
    signInUrl: string;
    rosterUrl: string | null;
    eventsUrl: string | null;
    enabled: boolean;
    lastRosterSyncAt: string | null;
    lastRosterResult: { ok: boolean; classes?: number; people?: number; disabled?: number; error?: string; needsConfirm?: boolean } | null;
  } | null;
  forTheirSystem: { ssoUrl: string; audience: string; jwksUrl: string; maxTokenSeconds: number };
  lastSignIn: Record<string, unknown> | null;
}

type Layout = "standard" | "paths" | "full";

const NO_PARTS: SystemParts = { base: "", issuerPath: "", signInPath: "", rosterPath: "", eventsPath: "" };

/** The three layouts a school's system can have, commonest first. */
const LAYOUTS: [Layout, string][] = [
  ["standard", "One base address, on the paths IS Quiz expects"],
  ["paths", "One base address, on the system's own paths"],
  ["full", "Each address written out in full"],
];

export default function ConnectedSystemPage() {
  return (
    <AppFrame>
      <ConnectedSystem />
    </AppFrame>
  );
}

/**
 * The school admin connects the school's own system: it signs people in to IS Quiz with a short-lived token and
 * IS Quiz pulls its roster. Shows what to set up on their side, and the last sign-in IS Quiz received.
 */
function ConnectedSystem() {
  const me = useMe();
  const [settings, setSettings] = useState<Settings | null>(null);
  const [form, setForm] = useState({ issuer: "", publicKeyPem: "", signInUrl: "", rosterUrl: "", eventsUrl: "" });
  /**
   * How the school's system lays its addresses out: "standard" means one base address and the paths IS Quiz
   * expects, "paths" one base address and the system's own paths, "full" each address written out in full.
   */
  const [layout, setLayout] = useState<Layout>("standard");
  const [parts, setParts] = useState<SystemParts>(NO_PARTS);
  // The base is only checked once the admin has left it, so a half-typed address isn't called wrong.
  const [baseLeft, setBaseLeft] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // The roster guard stopped a copy that would switch off many people: the admin may copy anyway.
  const [needsConfirm, setNeedsConfirm] = useState(false);
  const [copied, setCopied] = useState(false);

  function show(s: Settings) {
    setSettings(s);
    if (s.system) {
      const saved = { issuer: s.system.issuer, signInUrl: s.system.signInUrl,
        rosterUrl: s.system.rosterUrl ?? "", eventsUrl: s.system.eventsUrl ?? "" };
      setForm({ ...saved, publicKeyPem: s.system.publicKeyPem });
      if (followsBase(s.system)) {
        setLayout("standard");
        return;
      }
      const split = partsFromAddresses(saved, s.schoolId);
      setParts(split ?? NO_PARTS);
      setLayout(split ? "paths" : "full");
    }
  }

  /** Edit one path or the base: the four addresses are rebuilt from them, so what is saved stays the full addresses. */
  function editParts(next: SystemParts) {
    setParts(next);
    setForm({ ...form, ...addressesFromParts(next, settings?.schoolId ?? "") });
  }

  function chooseLayout(next: Layout) {
    setLayout(next);
    if (next === "standard") {
      setForm({ ...form, ...addressesFromBase(form.issuer), issuer: form.issuer });
    } else if (next === "paths") {
      setParts(partsFromAddresses(form, settings?.schoolId ?? "") ?? NO_PARTS);
    }
  }

  useEffect(() => {
    if (!isSchoolAdmin(me) || isIndependent(me)) return;
    api<Settings>("/api/v1/admin/connected-system").then(show)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load these settings."));
  }, [me]);

  async function run(step: string, path: string, method: string, body: unknown, done: string) {
    setBusy(step);
    setError(null);
    setNotice(null);
    setNeedsConfirm(false);
    try {
      show(await api<Settings>(path, { method, body }));
      setNotice(done);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That did not work. Please try again.");
      setNeedsConfirm(e instanceof ApiError && e.code === "roster_needs_confirm");
    }
    setBusy(null);
  }

  async function copySchoolId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Your browser didn't allow copying. Select the school id and copy it yourself.");
    }
  }

  if (!isSchoolAdmin(me) || isIndependent(me)) {
    return <div className="alert alert-danger">Only a school&apos;s IS Quiz admins can connect its system.</div>;
  }
  if (!settings) return error ? <div className="alert alert-danger" role="alert">{error}</div> : <LoadingState rows={5} label="Loading these settings" />;
  const s = settings.system;
  const t = settings.forTheirSystem;
  const last = settings.lastSignIn;
  // Only once the admin has left the field, so a half-typed address is not called wrong while they are typing.
  const baseWrong = baseLeft && parts.base.trim() !== "" && !isBaseOnly(parts.base);

  return (
    <div className="stack adm-page">
      <PageHeader title="Your school's own system"
                  description="Optional. Connect it, and people sign in to IS Quiz straight from your school's system, and IS Quiz copies your classes from it every night."
                  action={s && <span className={"chip " + (s.enabled ? "chip-ok" : "chip-warn")}>{s.enabled ? "Switched on" : "Switched off"}</span>} />
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
          {needsConfirm && (
            <div className="row adm-alert-actions">
              <button className="btn btn-light" type="button" disabled={busy !== null}
                      onClick={() => run("roster", "/api/v1/admin/connected-system/roster-sync?confirm=true", "POST", undefined,
                        "People and classes copied.")}>
                {busy === "roster" ? "Copying…" : "Copy anyway"}
              </button>
            </div>
          )}
        </div>
      )}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}

      <section className="card stack" aria-labelledby="cs-setup">
        <h2 id="cs-setup" className="adm-num-heading"><StepNumber n={1} />Set up your school&apos;s system</h2>
        <p className="muted">Give these to whoever runs your school&apos;s system. The full guide is the IS Quiz connected-system contract.</p>
        <dl className="detail-grid adm-details">
          <dt>Send people to (form POST of <code>token</code>)</dt><dd><code>{t.ssoUrl}</code></dd>
          <dt>Audience (<code>aud</code>)</dt><dd><code>{t.audience}</code></dd>
          <dt>Token lifetime</dt><dd>{t.maxTokenSeconds} seconds at most, signed with RS256</dd>
          <dt>IS Quiz&apos;s public key (to check roster requests and game events)</dt><dd><code>{t.jwksUrl}</code></dd>
          <dt id="cs-school-id-label">Your school&apos;s id in IS Quiz (the <code>school</code> claim in IS Quiz&apos;s requests)</dt>
          <dd className="adm-copy-inline">
            <code aria-labelledby="cs-school-id-label">{settings.schoolId}</code>
            <button className="btn btn-light btn-sm" type="button" onClick={() => copySchoolId(settings.schoolId)}
                    aria-describedby="cs-school-id-label">
              {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <span className="sr-only" aria-live="polite">{copied ? "School id copied" : ""}</span>
          </dd>
        </dl>
      </section>

      <form className="card stack" aria-labelledby="cs-about"
            onSubmit={(e) => { e.preventDefault(); run("save", "/api/v1/admin/connected-system", "PUT", form, "Saved."); }}>
        <h2 id="cs-about" className="adm-num-heading"><StepNumber n={2} />Tell IS Quiz about it</h2>
        <fieldset className="stack">
          <legend>How its addresses are laid out</legend>
          {LAYOUTS.map(([value, label]) => (
            <label className="row" key={value}>
              <input type="radio" name="cs-layout" value={value} checked={layout === value}
                     onChange={() => chooseLayout(value)} />
              {label}
            </label>
          ))}
        </fieldset>
        {layout === "paths" ? (
          <div className="field">
            <p className="hint adm-hint-above" id="cs-base-hint">
              Scheme, host and port only, such as http://localhost:9000. Everything after it goes in the paths below.
            </p>
            <FloatingInput id="cs-base" label="Its base address" type="text" inputMode="url" required maxLength={200}
                           pattern="https?://[^/?#]+/?" aria-describedby={baseWrong ? "cs-base-hint cs-base-error" : "cs-base-hint"}
                           autoCapitalize="off" autoCorrect="off" spellCheck={false} value={parts.base}
                           onBlur={() => setBaseLeft(true)} onChange={(e) => editParts({ ...parts, base: e.target.value })} />
            {baseWrong && (
              <p className="hint adm-field-error" id="cs-base-error">
                <span role="img" aria-label="Error">❌</span> Keep the base to the port, such as http://localhost:9000, and move the rest
                (for example /schools/{SCHOOL_PLACEHOLDER}) into the issuer path below.
              </p>
            )}
          </div>
        ) : (
          <div className="field">
            <FloatingInput id="cs-issuer" label={layout === "full" ? "Issuer (iss in its tokens)" : "Your school system's base address"}
                           type="text" inputMode="url" maxLength={200} required aria-describedby="cs-issuer-hint"
                           autoCapitalize="off" autoCorrect="off" spellCheck={false} value={form.issuer}
                           onChange={(e) => setForm(layout === "full" ? { ...form, issuer: e.target.value }
                             : { ...form, ...addressesFromBase(e.target.value), issuer: e.target.value })} />
            <p className="hint" id="cs-issuer-hint">
              {layout === "full" ? "The issuer exactly as your school's system signs it."
                : "Copy it from your school's system (its Issuer). The sign-in, roster and events addresses are built from it."}
            </p>
          </div>
        )}
        <div className="field">
          <FloatingTextarea id="cs-key" label="Its public key (PEM)" className="adm-mono" rows={6} required
                            spellCheck={false} value={form.publicKeyPem}
                            onChange={(e) => setForm({ ...form, publicKeyPem: e.target.value })} />
          <p className="hint">An RSA key of at least 2048 bits. Never paste a private key here.</p>
        </div>
        {layout === "paths" && (
          <>
            <p className="hint" id="cs-paths-hint">
              Each path starts at the base address. Write {SCHOOL_PLACEHOLDER} where the school&apos;s id goes and IS Quiz
              fills it in, so the same paths fit every school. Leave the issuer path empty if the base itself is the issuer.
            </p>
            <div className="form-grid">
              <FloatingInput id="cs-issuer-path" label="Issuer path" type="text" aria-describedby="cs-paths-hint"
                             autoCapitalize="off" autoCorrect="off" spellCheck={false} value={parts.issuerPath}
                             onChange={(e) => editParts({ ...parts, issuerPath: e.target.value })} />
              <FloatingInput id="cs-signin-path" label="Sign-in path" type="text" required aria-describedby="cs-paths-hint"
                             autoCapitalize="off" autoCorrect="off" spellCheck={false} value={parts.signInPath}
                             onChange={(e) => editParts({ ...parts, signInPath: e.target.value })} />
              <FloatingInput id="cs-roster-path" label="Roster path (optional)" type="text" aria-describedby="cs-paths-hint"
                             autoCapitalize="off" autoCorrect="off" spellCheck={false} value={parts.rosterPath}
                             onChange={(e) => editParts({ ...parts, rosterPath: e.target.value })} />
              <div className="field wide">
                <p className="hint adm-hint-above" id="cs-events-path-hint">
                  Quiz tells your school&apos;s system here when a class game opens and ends, so it can let that class know.
                </p>
                <FloatingInput id="cs-events-path" label="Events path (optional)" type="text"
                               aria-describedby="cs-events-path-hint cs-paths-hint" autoCapitalize="off" autoCorrect="off"
                               spellCheck={false} value={parts.eventsPath}
                               onChange={(e) => editParts({ ...parts, eventsPath: e.target.value })} />
              </div>
            </div>
          </>
        )}
        {layout === "full" ? (
          <div className="form-grid">
            <FloatingInput id="cs-signin" label="Where people sign in there" type="url" required value={form.signInUrl}
                           onChange={(e) => setForm({ ...form, signInUrl: e.target.value })} />
            <FloatingInput id="cs-roster" label="Roster address (optional)" type="url" value={form.rosterUrl}
                           onChange={(e) => setForm({ ...form, rosterUrl: e.target.value })}
                           autoCapitalize="off" autoCorrect="off" spellCheck={false} />
            <div className="field wide">
              <p className="hint adm-hint-above" id="cs-events-hint">
                Quiz tells your school&apos;s system here when a class game opens and ends, so it can let that class know.
              </p>
              <FloatingInput id="cs-events" label="Events address (optional)" type="url" value={form.eventsUrl}
                             aria-describedby="cs-events-hint" onChange={(e) => setForm({ ...form, eventsUrl: e.target.value })}
                             autoCapitalize="off" autoCorrect="off" spellCheck={false} />
            </div>
          </div>
        ) : form.issuer.trim() !== "" && (
          <dl className="detail-grid adm-details">
            {layout === "paths" && <><dt>Issuer</dt><dd className="adm-mono">{form.issuer}</dd></>}
            <dt>Where people sign in there</dt><dd className="adm-mono">{form.signInUrl}</dd>
            <dt>Roster address</dt><dd className="adm-mono">{form.rosterUrl}</dd>
            <dt>Events address</dt><dd className="adm-mono">{form.eventsUrl}</dd>
          </dl>
        )}
        <div className="row">
          <button className="btn btn-primary" type="submit" disabled={busy !== null}>{busy === "save" ? "Saving…" : "Save"}</button>
        </div>
      </form>

      {s && (
        <section className="card stack" aria-labelledby="cs-switch">
          <h2 id="cs-switch" className="adm-num-heading"><StepNumber n={3} />Try it, then switch it on</h2>
          <p>
            Open IS Quiz from your school&apos;s system once. The last sign-in IS Quiz received:
          </p>
          {last ? (
            <div className={"alert " + (last.ok ? "alert-success" : "alert-warning")}>
              {last.ok ? <>Signed in <strong>{String(last.name ?? "")}</strong> ({String(last.role ?? "")})</> : <>Refused: {String(last.message ?? last.reason ?? "")}</>}
              {last.at ? <span className="muted"> · {new Date(String(last.at)).toLocaleString()}</span> : null}
            </div>
          ) : <p className="muted">None yet.</p>}
          <div className="row">
            <button className={s.enabled ? "btn btn-light" : "btn btn-primary"} type="button" disabled={busy !== null}
                    onClick={() => run("enable", "/api/v1/admin/connected-system/enable", "POST", { enabled: !s.enabled },
                      s.enabled ? "Switched off: people sign in on your school's IS Quiz page instead." : "Switched on: people can sign in from your school's system.")}>
              {s.enabled ? "Switch off" : "Switch on"}
            </button>
            {s.rosterUrl && (
              <button className="btn btn-light" type="button" disabled={busy !== null}
                      onClick={() => run("roster", "/api/v1/admin/connected-system/roster-sync", "POST", undefined, "People and classes copied.")}>
                {busy === "roster" ? "Copying…" : "Copy people now"}
              </button>
            )}
          </div>
          {s.lastRosterResult && (
            <p className="muted">
              Last roster copy{s.lastRosterSyncAt ? " " + new Date(s.lastRosterSyncAt).toLocaleString() : ""}:{" "}
              {s.lastRosterResult.ok
                ? `${s.lastRosterResult.people ?? 0} people, ${s.lastRosterResult.classes ?? 0} classes, ${s.lastRosterResult.disabled ?? 0} switched off`
                : s.lastRosterResult.error}
            </p>
          )}
        </section>
      )}

      {s && (
        <ScoreDelivery path="/api/v1/admin/connected-system/scores" title="Scores sent to your school's system"
                       description={s.eventsUrl
                         ? "When a class game or assignment ends, IS Quiz sends each student's score to the events address. A score that fails is tried again a few times on its own."
                         : "Add an events address above, and IS Quiz sends each student's score there when a class game or assignment ends."} />
      )}

      <p className="muted">
        Using an LMS such as Canvas, Moodle, Schoology or Brightspace? <Link href="/admin/lti">Connect your LMS (LTI 1.3)</Link>.
        {" "}Want your identity provider to add and switch off people itself? <Link href="/admin/scim">Set up provisioning (SCIM)</Link>.
      </p>
    </div>
  );
}

/** A setup step's number in front of its heading; screen readers hear "Step 1:". */
function StepNumber({ n }: { n: number }) {
  return <><span className="adm-num" aria-hidden="true">{n}</span><span className="sr-only">Step {n}: </span></>;
}
