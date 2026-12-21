"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { EmptyState, LoadingState } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";

type Source = "PLATFORM" | "OWN" | "SWITCHED_OFF";
interface School {
  tenantId: string; name: string; emailSource: Source; fromAddress: string | null; emailVerifiedAt: string | null;
  storageSource: Source; bucket: string | null; region: string | null; storageVerifiedAt: string | null;
  openProblems: number; failures24h: number; failures7d: number; lastError: string | null; lastErrorAt: string | null;
}
interface Overview { summary: { schools: number; ownEmail: number; ownStorage: number; failingNow: number }; schools: School[] }
interface Problem {
  id: string; kind: string; action: string; status: string; reasonCode: string; message: string; label: string | null;
  recipients: number | null; attempts: number; createdAt: string; lastSeenAt: string; resolvedAt: string | null; resolution: string | null;
}

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : "Never");
const SOURCE: Record<Source, { text: string; chip: string }> = {
  PLATFORM: { text: "IS Quiz default", chip: "chip" },
  OWN: { text: "School's own", chip: "chip chip-ok" },
  SWITCHED_OFF: { text: "Switched back", chip: "chip chip-warn" },
};

function message(e: unknown): string {
  return e instanceof ApiError ? e.message : "That did not work. Please try again.";
}

/**
 * The platform console's Integrations tab: which schools send email through their own SendGrid and keep files in their
 * own S3, which are failing, what failed (read only), and the actions: switch a school back to IS Quiz's accounts, switch
 * it on again, and remind its admins. Never shows a key, a secret or a recipient's address. Every action is logged.
 */
export function IntegrationsConsole({ onError, onNotice }: { onError: (m: string | null) => void; onNotice: (m: string | null) => void }) {
  const [data, setData] = useState<Overview | null>(null);
  const [failingOnly, setFailingOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [problems, setProblems] = useState<Problem[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    const u = new URLSearchParams();
    if (failingOnly) u.set("failingOnly", "true");
    if (q) u.set("q", q);
    api<Overview>("/api/v1/platform/integrations?" + u.toString()).then((o) => { setData(o); onError(null); })
      .catch((e: unknown) => onError(message(e)));
  }, [failingOnly, q, onError]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const t = window.setTimeout(() => setQ(search.trim()), 300);
    return () => window.clearTimeout(t);
  }, [search]);

  async function show(id: string) {
    if (open === id) { setOpen(null); return; }
    setOpen(id);
    setProblems(null);
    try {
      setProblems(await api<Problem[]>("/api/v1/platform/integrations/" + id + "/problems"));
    } catch (e) {
      onError(message(e));
    }
  }

  async function act(id: string, path: string, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(id + path);
    onError(null);
    onNotice(null);
    try {
      const r = await api<{ message: string }>("/api/v1/platform/integrations/" + id + "/" + path, { method: "POST", body: {} });
      onNotice(r.message);
      load();
    } catch (e) {
      onError(message(e));
    }
    setBusy(null);
  }

  if (!data) return <LoadingState rows={4} label="Loading integrations" />;
  const t = data.summary;

  return (
    <div className="stack">
      <div className="int-tiles" role="group" aria-label="Summary">
        <div className="card"><p className="muted">Schools with their own accounts</p><p><strong>{t.schools}</strong></p></div>
        <div className="card"><p className="muted">Own email (SendGrid)</p><p><strong>{t.ownEmail}</strong></p></div>
        <div className="card"><p className="muted">Own storage (S3)</p><p><strong>{t.ownStorage}</strong></p></div>
        <div className="card"><p className="muted">Failing now</p><p><strong>{t.failingNow}</strong></p></div>
      </div>
      <form className="report-filters" aria-label="Filter schools" onSubmit={(e) => e.preventDefault()}>
        <FloatingInput id="int-q" label="School name" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="check">
          <input type="checkbox" checked={failingOnly} onChange={(e) => setFailingOnly(e.target.checked)} />
          <span>Failing only</span>
        </label>
      </form>
      {data.schools.length === 0 ? (
        <EmptyState title="No school has its own accounts yet">
          A school appears here once it saves its own SendGrid or S3 details, or one of them fails.
        </EmptyState>
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Schools and their integrations">
          <table className="sticky-head adm-table">
            <thead>
              <tr>
                <th scope="col">School</th><th scope="col">Email</th><th scope="col">Storage</th><th scope="col">Last checked</th>
                <th scope="col">Failures 24h / 7d</th><th scope="col">Last problem</th><th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {data.schools.map((s) => (
                <Fragment key={s.tenantId}>
                  <tr>
                    <th scope="row">
                      {s.name}
                      {s.openProblems > 0 && <div><span className="chip chip-danger">{s.openProblems} open</span></div>}
                    </th>
                    <td><span className={SOURCE[s.emailSource].chip}>{SOURCE[s.emailSource].text}</span>{s.fromAddress && <div className="hint">{s.fromAddress}</div>}</td>
                    <td><span className={SOURCE[s.storageSource].chip}>{SOURCE[s.storageSource].text}</span>{s.bucket && <div className="hint">{s.bucket} · {s.region}</div>}</td>
                    <td>
                      <div className="hint">Email: {when(s.emailVerifiedAt)}</div>
                      <div className="hint">Storage: {when(s.storageVerifiedAt)}</div>
                    </td>
                    <td>{s.failures24h} / {s.failures7d}</td>
                    <td>{s.lastError ?? "None"}{s.lastErrorAt && <div className="hint">{when(s.lastErrorAt)}</div>}</td>
                    <td>
                      <div className="row">
                        <button type="button" className="btn btn-sm btn-light" aria-expanded={open === s.tenantId} onClick={() => show(s.tenantId)}>
                          {open === s.tenantId ? "Hide problems" : "Problems"}
                        </button>
                        {s.openProblems > 0 && (
                          <button type="button" className="btn btn-sm btn-light" disabled={busy !== null}
                                  onClick={() => act(s.tenantId, "remind", `Email ${s.name}'s admins about what is failing?`)}>Remind admins</button>
                        )}
                        {s.emailSource === "OWN" && (
                          <button type="button" className="btn btn-sm btn-light" disabled={busy !== null}
                                  onClick={() => act(s.tenantId, "email/switch-back", `Send ${s.name}'s email through IS Quiz's own account instead? Their details stay saved.`)}>Email: use IS Quiz</button>
                        )}
                        {s.emailSource === "SWITCHED_OFF" && (
                          <button type="button" className="btn btn-sm btn-light" disabled={busy !== null}
                                  onClick={() => act(s.tenantId, "email/switch-on")}>Email: use theirs</button>
                        )}
                        {s.storageSource === "OWN" && (
                          <button type="button" className="btn btn-sm btn-light" disabled={busy !== null}
                                  onClick={() => act(s.tenantId, "storage/switch-back", `Save ${s.name}'s new files in IS Quiz's own storage instead? Their details stay saved, and files already in their bucket still open.`)}>Storage: use IS Quiz</button>
                        )}
                        {s.storageSource === "SWITCHED_OFF" && (
                          <button type="button" className="btn btn-sm btn-light" disabled={busy !== null}
                                  onClick={() => act(s.tenantId, "storage/switch-on")}>Storage: use theirs</button>
                        )}
                      </div>
                    </td>
                  </tr>
                  {open === s.tenantId && (
                    <tr>
                      <td colSpan={7}>
                        {!problems ? <LoadingState rows={2} label="Loading problems" /> : problems.length === 0
                          ? <p className="muted">No problems recorded for this school.</p>
                          : (
                            <ul className="stack">
                              {problems.map((p) => (
                                <li key={p.id}>
                                  <span className={"chip " + (p.status === "OPEN" ? "chip-danger" : "chip-ok")}>{p.status === "OPEN" ? "Open" : "Resolved"}</span>{" "}
                                  <strong>{p.kind === "EMAIL" ? "Email" : "Storage"}</strong>: {p.message}
                                  <div className="hint">
                                    {when(p.lastSeenAt)}{p.attempts > 1 ? ` · ${p.attempts} times` : ""}{p.label ? ` · ${p.label}` : ""}
                                    {p.recipients ? ` · ${p.recipients} ${p.recipients === 1 ? "recipient" : "recipients"}` : ""}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
