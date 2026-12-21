"use client";

import { useCallback, useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { FloatingInput, FloatingPasswordInput } from "@/components/ui/FloatingField";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { isIndependent, isSchoolAdmin, useMe } from "@/lib/me";
import { DATE_PRESETS, isoDay, presetRange, type DatePreset } from "@/lib/reports";

interface EmailView {
  configured: boolean; usingOwn: boolean; platformDisabled: boolean; keyLast4: string | null;
  fromAddress: string | null; fromName: string | null; replyTo: string | null; verifiedAt: string | null;
  updatedAt: string | null; updatedByName: string | null; platformFromAddress: string | null;
  openProblems: number; failuresLast24h: number;
}
interface StorageView {
  configured: boolean; usingOwn: boolean; platformDisabled: boolean; bucket: string | null; region: string | null;
  accessKeyLast4: string | null; secretLast4: string | null; verifiedAt: string | null; updatedAt: string | null;
  updatedByName: string | null; openProblems: number; failuresLast24h: number;
}
interface View { available: boolean; email: EmailView; storage: StorageView }
interface TestResult { ok: boolean; code: string; message: string; hint: string | null; sentTo: string | null }
interface Problem {
  id: string; kind: "EMAIL" | "STORAGE"; action: string; status: "OPEN" | "RESOLVED"; reasonCode: string; message: string;
  hint: string; label: string | null; recipients: number | null; attempts: number; createdAt: string; lastSeenAt: string;
  resolvedAt: string | null; resolvedByName: string | null; resolution: string | null; canRetry: boolean;
}

const RESOLUTIONS: Record<string, string> = {
  MANUAL: "Closed by hand", RETRIED: "Sent again", SETTINGS_CHANGED: "Settings changed", REMOVED: "Account removed",
};
const ACTIONS: Record<string, string> = {
  SEND_EMAIL: "Sending an email", PUT: "Saving a file", GET: "Opening a file", DELETE: "Deleting a file", LIST: "Listing files", TEST: "Test",
};

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "Never");

export default function IntegrationsPage() {
  return (
    <AppFrame>
      <Integrations />
    </AppFrame>
  );
}

/**
 * The school admin's own SendGrid (email) and S3 (files) accounts, and a list of what went wrong with them. With
 * nothing saved, IS Quiz's own accounts are used. Keys are typed in once and never shown again.
 */
function Integrations() {
  const me = useMe();
  const [view, setView] = useState<View | null>(null);
  const [tab, setTab] = useState<"settings" | "problems">("settings");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    api<View>("/api/v1/admin/integrations").then(setView)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load these settings."));
  }, []);

  useEffect(() => {
    if (!isSchoolAdmin(me) || isIndependent(me)) return;
    load();
  }, [me, load]);

  if (!isSchoolAdmin(me) || isIndependent(me)) {
    return <div className="alert alert-danger">Only a school&apos;s IS Quiz admins can connect its own email and storage accounts.</div>;
  }
  if (!view) return error ? <div className="alert alert-danger" role="alert">{error}</div> : <LoadingState rows={5} label="Loading these settings" />;
  if (!view.available) {
    return <div className="alert alert-danger">Your workspace uses IS Quiz&apos;s own email and storage. Only a school can connect its own accounts.</div>;
  }
  const open = view.email.openProblems + view.storage.openProblems;

  return (
    <div className="stack">
      <PageHeader title="Integrations"
                  description="Send your school's email through your own SendGrid account and keep its files in your own S3 bucket. Leave a card empty and IS Quiz's own account is used." />
      {open > 0 && tab !== "problems" && (
        <div className="alert alert-danger" role="alert">
          {open} {open === 1 ? "problem needs" : "problems need"} your attention.{" "}
          <button type="button" className="btn btn-sm btn-light" onClick={() => setTab("problems")}>See what failed</button>
        </div>
      )}
      <div className="tabs" role="tablist" aria-label="Integrations">
        <button type="button" role="tab" aria-selected={tab === "settings"} onClick={() => setTab("settings")}>Settings</button>
        <button type="button" role="tab" aria-selected={tab === "problems"} onClick={() => setTab("problems")}>
          Problems{open > 0 && <span className="badge-count">{open}</span>}
        </button>
      </div>
      {tab === "settings" ? <Settings view={view} reload={load} /> : <Problems onChange={load} />}
    </div>
  );
}

function SourceChip({ own, disabled, failing }: { own: boolean; disabled: boolean; failing: boolean }) {
  if (disabled) return <span className="chip chip-warn">Switched off by IS Quiz: using IS Quiz&apos;s account</span>;
  if (!own) return <span className="chip">Using IS Quiz&apos;s account</span>;
  return <span className={"chip " + (failing ? "chip-danger" : "chip-ok")}>{failing ? "Your account is failing" : "Using your account"}</span>;
}

function Result({ r }: { r: TestResult }) {
  return (
    <div className={"alert " + (r.ok ? "alert-success" : "alert-danger")} role={r.ok ? "status" : "alert"}>
      <strong>{r.ok ? "Works." : "Did not work."}</strong> {r.message}
      {r.hint && !r.ok && <div className="hint">{r.hint}</div>}
    </div>
  );
}

function Settings({ view, reload }: { view: View; reload: () => void }) {
  const e = view.email;
  const s = view.storage;
  const [mail, setMail] = useState({ apiKey: "", fromAddress: e.fromAddress ?? "", fromName: e.fromName ?? "", replyTo: e.replyTo ?? "", to: "" });
  const [files, setFiles] = useState({ bucket: s.bucket ?? "", region: s.region ?? "", accessKeyId: "", secretAccessKey: "" });
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ card: "email" | "storage"; text: string } | null>(null);
  const [error, setError] = useState<{ card: "email" | "storage"; text: string } | null>(null);
  const [result, setResult] = useState<{ card: "email" | "storage"; r: TestResult } | null>(null);

  async function run(card: "email" | "storage", step: string, work: () => Promise<string | TestResult>) {
    setBusy(step);
    setNotice(null);
    setError(null);
    setResult(null);
    try {
      const out = await work();
      if (typeof out === "string") setNotice({ card, text: out });
      else setResult({ card, r: out });
      reload();
    } catch (err) {
      setError({ card, text: err instanceof ApiError ? err.message : "That did not work. Please try again." });
    }
    setBusy(null);
  }

  const saveMail = (ev: React.FormEvent) => {
    ev.preventDefault();
    run("email", "save-email", async () => {
      await api("/api/v1/admin/integrations/email", { method: "PUT", body: { apiKey: mail.apiKey, fromAddress: mail.fromAddress, fromName: mail.fromName, replyTo: mail.replyTo } });
      setMail((m) => ({ ...m, apiKey: "" }));
      return "Saved. New emails go through your SendGrid account. Send a test email to check it.";
    });
  };
  const saveFiles = (ev: React.FormEvent) => {
    ev.preventDefault();
    run("storage", "save-storage", async () => {
      await api("/api/v1/admin/integrations/storage", { method: "PUT", body: files });
      setFiles((f) => ({ ...f, accessKeyId: "", secretAccessKey: "" }));
      return "Saved. New files go to your bucket. Run the test to check it.";
    });
  };
  const remove = (card: "email" | "storage") => {
    if (!window.confirm(card === "email"
      ? "Go back to IS Quiz's own email account? Emails already sent are not affected."
      : "Go back to IS Quiz's own storage? Files already in your bucket stay there, and are still opened from it.")) return;
    run(card, "remove-" + card, async () => {
      await api("/api/v1/admin/integrations/" + card, { method: "DELETE" });
      if (card === "email") setMail({ apiKey: "", fromAddress: "", fromName: "", replyTo: "", to: "" });
      else setFiles({ bucket: "", region: "", accessKeyId: "", secretAccessKey: "" });
      return "Removed. IS Quiz's own account is used again.";
    });
  };

  return (
    <div className="stack">
      <form className="card stack" onSubmit={saveMail} aria-labelledby="int-email">
        <div className="row">
          <h2 id="int-email">Email (SendGrid)</h2>
          <SourceChip own={e.usingOwn} disabled={e.platformDisabled} failing={e.openProblems > 0} />
        </div>
        <p className="hint">
          Emails from your school (invitations, sign-in help, digests) go out from your address through your SendGrid account.
          Use an API key with the Mail Send permission, and a From address you have verified in SendGrid.
          {!e.configured && e.platformFromAddress ? <> Without one, they come from IS Quiz ({e.platformFromAddress}).</> : null}
        </p>
        {e.configured && (
          <p className="hint">
            Saved key ending in <code>{e.keyLast4}</code> · last checked {when(e.verifiedAt)}
            {e.updatedByName ? <> · changed by {e.updatedByName}, {when(e.updatedAt)}</> : null}
          </p>
        )}
        <div className="form-grid">
          <div className="wide">
            <FloatingPasswordInput id="int-key" label={e.configured ? "New API key (leave empty to keep the saved one)" : "SendGrid API key"}
                                   value={mail.apiKey} required={!e.configured} autoComplete="new-password" onChange={(v) => setMail({ ...mail, apiKey: v })} />
          </div>
          <FloatingInput id="int-from" label="From address" type="email" required value={mail.fromAddress} maxLength={254}
                         onChange={(ev) => setMail({ ...mail, fromAddress: ev.target.value })} />
          <FloatingInput id="int-name" label="From name" value={mail.fromName} maxLength={80}
                         onChange={(ev) => setMail({ ...mail, fromName: ev.target.value })} />
          <FloatingInput id="int-reply" label="Reply-to address (optional)" type="email" value={mail.replyTo} maxLength={254}
                         onChange={(ev) => setMail({ ...mail, replyTo: ev.target.value })} />
          <FloatingInput id="int-to" label="Send the test email to" type="email" value={mail.to} maxLength={254}
                         onChange={(ev) => setMail({ ...mail, to: ev.target.value })} />
        </div>
        {error?.card === "email" && <div className="alert alert-danger" role="alert">{error.text}</div>}
        {notice?.card === "email" && <div className="alert alert-success" role="status">{notice.text}</div>}
        {result?.card === "email" && <Result r={result.r} />}
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>{busy === "save-email" ? "Saving…" : "Save"}</button>
          <button type="button" className="btn btn-light" disabled={busy !== null || !e.configured}
                  onClick={() => run("email", "test-email", () => api<TestResult>("/api/v1/admin/integrations/email/test", { method: "POST", body: { to: mail.to } }))}>
            {busy === "test-email" ? "Sending…" : "Send test email"}
          </button>
          {e.configured && <button type="button" className="btn btn-light" disabled={busy !== null} onClick={() => remove("email")}>Remove</button>}
        </div>
      </form>

      <form className="card stack" onSubmit={saveFiles} aria-labelledby="int-files">
        <div className="row">
          <h2 id="int-files">Files (Amazon S3)</h2>
          <SourceChip own={s.usingOwn} disabled={s.platformDisabled} failing={s.openProblems > 0} />
        </div>
        <p className="hint">
          Pictures, recordings and email attachments of your school are saved in your own bucket. Use an IAM user that may read,
          write, list and delete objects in it. Files saved before you connected stay where they are and still open.
        </p>
        {s.configured && (
          <p className="hint">
            Saved: <code>{s.bucket}</code> in <code>{s.region}</code>, access key ending <code>{s.accessKeyLast4}</code>, secret ending <code>{s.secretLast4}</code>
            {" "}· last checked {when(s.verifiedAt)}{s.updatedByName ? <> · changed by {s.updatedByName}, {when(s.updatedAt)}</> : null}
          </p>
        )}
        <div className="form-grid">
          <FloatingInput id="int-bucket" label="Bucket name" required value={files.bucket} maxLength={63}
                         onChange={(ev) => setFiles({ ...files, bucket: ev.target.value })} />
          <FloatingInput id="int-region" label="Region (for example ap-south-1)" required value={files.region} maxLength={30}
                         onChange={(ev) => setFiles({ ...files, region: ev.target.value })} />
          <FloatingInput id="int-akid" label={s.configured ? "New access key ID (leave empty to keep)" : "Access key ID"} required={!s.configured}
                         autoComplete="off" value={files.accessKeyId} maxLength={128}
                         onChange={(ev) => setFiles({ ...files, accessKeyId: ev.target.value })} />
          <FloatingPasswordInput id="int-secret" label={s.configured ? "New secret access key (leave empty to keep)" : "Secret access key"}
                                 value={files.secretAccessKey} required={!s.configured} autoComplete="new-password"
                                 onChange={(v) => setFiles({ ...files, secretAccessKey: v })} />
        </div>
        {error?.card === "storage" && <div className="alert alert-danger" role="alert">{error.text}</div>}
        {notice?.card === "storage" && <div className="alert alert-success" role="status">{notice.text}</div>}
        {result?.card === "storage" && <Result r={result.r} />}
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={busy !== null}>{busy === "save-storage" ? "Saving…" : "Save"}</button>
          <button type="button" className="btn btn-light" disabled={busy !== null || !s.configured}
                  onClick={() => run("storage", "test-storage", () => api<TestResult>("/api/v1/admin/integrations/storage/test", { method: "POST" }))}>
            {busy === "test-storage" ? "Testing…" : "Test"}
          </button>
          {s.configured && <button type="button" className="btn btn-light" disabled={busy !== null} onClick={() => remove("storage")}>Remove</button>}
        </div>
      </form>
    </div>
  );
}

function Problems({ onChange }: { onChange: () => void }) {
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("OPEN");
  const [range, setRange] = useState<{ from: string; to: string } | null>(null);
  const [custom, setCustom] = useState(false);
  const [rows, setRows] = useState<Problem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const today = isoDay(new Date());
  const from = range?.from ?? "";
  const to = range?.to ?? "";

  const load = useCallback(() => {
    const q = new URLSearchParams();
    if (kind) q.set("kind", kind);
    if (status) q.set("status", status);
    if (from) q.set("from", from);
    if (to) q.set("to", to);
    api<Problem[]>("/api/v1/admin/integrations/problems?" + q.toString()).then((r) => { setRows(r); setError(null); })
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the problems."));
  }, [kind, status, from, to]);

  useEffect(() => { load(); }, [load]);

  function activePreset(): DatePreset | "all" {
    if (custom) return "custom";
    if (!range) return "all";
    for (const p of DATE_PRESETS) {
      if (p.value === "custom") continue;
      const r = presetRange(p.value);
      if (r && r.from === from && r.to === to) return p.value;
    }
    return "custom";
  }
  function pickPreset(p: DatePreset | "all") {
    setCustom(p === "custom");
    if (p === "all") setRange(null);
    else if (p === "custom") setRange(range ?? { from: today, to: today });
    else setRange(presetRange(p));
  }

  async function act(id: string, what: "resolve" | "retry") {
    setBusy(id + what);
    setNotice(null);
    setError(null);
    try {
      const out = await api<{ message?: string }>("/api/v1/admin/integrations/problems/" + id + "/" + what, { method: "POST", body: {} });
      setNotice(what === "retry" ? (out.message ?? "Sent again.") : "Closed.");
      load();
      onChange();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That did not work. Please try again.");
    }
    setBusy(null);
  }

  const shown = activePreset();
  return (
    <div className="stack">
      <form className="report-filters" aria-label="Filter problems" onSubmit={(ev) => ev.preventDefault()}>
        <div className="field">
          <label htmlFor="pr-kind">What</label>
          <select id="pr-kind" value={kind} onChange={(ev) => setKind(ev.target.value)}>
            <option value="">Email and files</option>
            <option value="EMAIL">Email</option>
            <option value="STORAGE">Files</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="pr-status">Status</label>
          <select id="pr-status" value={status} onChange={(ev) => setStatus(ev.target.value)}>
            <option value="OPEN">Open</option>
            <option value="RESOLVED">Resolved</option>
            <option value="">All</option>
          </select>
        </div>
        <div className="date-presets">
          {[{ value: "all" as const, label: "All time" }, ...DATE_PRESETS].map((p) => (
            <button key={p.value} type="button" className={"btn btn-sm" + (shown === p.value ? " btn-primary" : " btn-light")}
                    onClick={() => pickPreset(p.value)}>{p.label}</button>
          ))}
        </div>
        {shown === "custom" && range && <>
          <FloatingInput id="pr-from" label="From" type="date" floated value={range.from} max={range.to}
                         onChange={(ev) => ev.target.value && setRange({ ...range, from: ev.target.value })} />
          <FloatingInput id="pr-to" label="To" type="date" floated value={range.to} min={range.from}
                         onChange={(ev) => ev.target.value && setRange({ ...range, to: ev.target.value })} />
        </>}
      </form>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}</div>}
      {!rows ? <LoadingState rows={4} label="Loading problems" /> : rows.length === 0 ? (
        <div className="card"><p className="muted">No problems here. When your own email or storage account fails, it is listed with what to do. Problems are kept for 90 days.</p></div>
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Problems">
          <table className="sticky-head adm-table">
            <thead>
              <tr><th scope="col">What</th><th scope="col">What happened</th><th scope="col">When</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <th scope="row">
                    {p.kind === "EMAIL" ? "Email" : "Files"}
                    <div className="hint">{ACTIONS[p.action] ?? p.action}{p.label ? " · " + p.label : ""}{p.recipients ? ` · ${p.recipients} ${p.recipients === 1 ? "recipient" : "recipients"}` : ""}</div>
                  </th>
                  <td>
                    {p.message}
                    {p.status === "OPEN" && <div className="hint">{p.hint}</div>}
                  </td>
                  <td>
                    {when(p.lastSeenAt)}
                    {p.attempts > 1 && <div className="hint">Happened {p.attempts} times since {when(p.createdAt)}</div>}
                  </td>
                  <td>
                    {p.status === "OPEN" ? <span className="chip chip-danger">Open</span>
                      : <><span className="chip chip-ok">Resolved</span><div className="hint">{RESOLUTIONS[p.resolution ?? ""] ?? ""}{p.resolvedByName ? " · " + p.resolvedByName : ""}</div></>}
                  </td>
                  <td>
                    {p.status === "OPEN" && (
                      <div className="row">
                        {p.canRetry && <button type="button" className="btn btn-sm btn-light" disabled={busy !== null} onClick={() => act(p.id, "retry")}>Send again</button>}
                        <button type="button" className="btn btn-sm btn-light" disabled={busy !== null} onClick={() => act(p.id, "resolve")}>Mark resolved</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
