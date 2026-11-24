"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, downloadFile } from "@/lib/api";
import {
  ConsoleDetail, ConsoleEmail, ConsolePage, EmailFile, KIND_LABEL, PROVIDER_NOT_RECORDED, statusChip, statusText, when,
} from "@/lib/communication";
import { AttachmentList } from "@/components/AttachmentList";
import { Paperclip, TriangleAlert } from "lucide-react";
import { EmptyState, LoadingState } from "@/components/ui/States";

function message(e: unknown, fallback: string): string {
  return e instanceof ApiError ? e.message : fallback;
}

/**
 * The platform console's Emails tab: every email Quizplayo stored, to every recipient, newest first, with the provider,
 * From, Reply-To, To, CC, BCC and attachments it was sent with. Opening one, showing its code or link, and downloading
 * an attachment are logged. With mail off this is how a code or link reaches the person: copy it and pass
 * it on. Only the Quizplayo team sees this page.
 */
export function EmailConsole({ onError, onNotice }: { onError: (m: string | null) => void; onNotice: (m: string | null) => void }) {
  const [status, setStatus] = useState("");
  const [kind, setKind] = useState("");
  const [provider, setProvider] = useState("");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState<ConsolePage | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [open, setOpen] = useState<ConsoleEmail | null>(null);

  const query = useCallback((before?: string) => {
    const u = new URLSearchParams();
    if (status) u.set("status", status);
    if (kind) u.set("kind", kind);
    if (provider) u.set("provider", provider);
    if (q) u.set("q", q);
    if (before) u.set("before", before);
    return "/api/v1/platform/emails?" + u.toString();
  }, [status, kind, provider, q]);

  const load = useCallback(() => {
    setPage(null);
    api<ConsolePage>(query()).then(setPage).catch((e: unknown) => onError(message(e, "Quizplayo could not load the emails.")));
  }, [query, onError]);
  useEffect(load, [load]);

  async function more() {
    if (!page || page.emails.length === 0) return;
    setLoadingMore(true);
    try {
      const r = await api<ConsolePage>(query(page.emails[page.emails.length - 1].createdAt));
      setPage({ ...r, emails: [...page.emails, ...r.emails] });
    } catch (e) {
      onError(message(e, "Quizplayo could not load more emails."));
    }
    setLoadingMore(false);
  }

  return (
    <section className="stack" aria-labelledby="emails-title">
      <h2 id="emails-title">Emails</h2>
      <p className="muted">
        Every email Quizplayo writes is stored here with what happened to it and what it was sent with. Opening an email,
        showing its code or link and downloading an attachment are written to the audit log.
      </p>
      {page?.mailOn && <p className="muted">Emails are sent through <strong>{page.provider}</strong>.</p>}
      {page && !page.mailOn && (
        <div className="alert alert-warning" role="status">
          <TriangleAlert aria-hidden="true" />
          <span>
            Mail is switched off on this server (ISQUIZ_MAIL_SERVICE=false): emails are stored, not sent. Open a pending
            one to copy its code or link and pass it on.
          </span>
        </div>
      )}
      {page && (
        <div className="con-stats con-stats-sm" role="group" aria-label="Today">
          <div className="con-stat"><span className="con-stat-label">Pending today</span><strong className="con-stat-value">{page.today.PENDING}</strong></div>
          <div className="con-stat"><span className="con-stat-label">Sent today</span><strong className="con-stat-value">{page.today.SENT}</strong></div>
          <div className="con-stat">
            <span className="con-stat-label">Failed today</span><strong className="con-stat-value">{page.today.FAILED}</strong>
            {page.today.FAILED > 0 && <span className="chip chip-danger">Needs a look</span>}
          </div>
        </div>
      )}
      <form className="con-filters" role="search" onSubmit={(e) => { e.preventDefault(); setQ(search.trim()); }}>
        <div className="field">
          <label htmlFor="em-status">Status</label>
          <select id="em-status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any status</option>
            <option value="PENDING">Pending</option>
            <option value="SENT">Sent</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="em-kind">Kind</label>
          <select id="em-kind" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Every kind</option>
            {Object.entries(KIND_LABEL).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="em-provider">Provider</label>
          <select id="em-provider" value={provider} onChange={(e) => setProvider(e.target.value)}>
            <option value="">Any provider</option>
            {page?.providers.map((p) => <option key={p} value={p}>{p}</option>)}
            {provider && provider !== PROVIDER_NOT_RECORDED && page && !page.providers.includes(provider)
              && <option value={provider}>{provider}</option>}
            <option value={PROVIDER_NOT_RECORDED}>Not recorded</option>
          </select>
        </div>
        <div className="field con-grow">
          <label htmlFor="em-q">Recipient</label>
          <div className="con-search">
            <input id="em-q" type="search" maxLength={254} value={search} onChange={(e) => setSearch(e.target.value)}
                   placeholder="Part of the address" />
            <button type="submit" className="btn btn-light btn-sm">Search</button>
          </div>
        </div>
      </form>

      {!page && <LoadingState rows={4} label="Loading the emails" />}
      {page && page.emails.length === 0 && <EmptyState title="No emails match">Try another status, kind or provider, or clear the search.</EmptyState>}
      {page && page.emails.length > 0 && (
        <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="emails-caption">
          <table>
            <caption id="emails-caption" className="sr-only">Stored emails, newest first</caption>
            <thead>
              <tr>
                <th scope="col">When</th><th scope="col">To</th><th scope="col">Subject</th><th scope="col">Kind</th><th scope="col">School</th>
                <th scope="col">Provider</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Open</span></th>
              </tr>
            </thead>
            <tbody>
              {page.emails.map((e) => (
                <tr key={e.id}>
                  <td className="con-nowrap">{when(e.createdAt)}</td>
                  <td className="con-wrap">
                    {e.to}
                    {e.recipients > 1 && <span className="con-sub">and {e.recipients - 1} more</span>}
                  </td>
                  <td className="con-wrap">
                    {e.subject}
                    {e.attachments > 0 && (
                      <span className="con-sub">
                        <Paperclip className="inline-icon" aria-hidden="true" />{e.attachments === 1 ? "1 attachment" : `${e.attachments} attachments`}
                      </span>
                    )}
                    {e.resentFrom && <span className="con-sub">Sent again by {e.resentBy}</span>}
                    {e.sentAgainAt && <span className="con-sub">Sent again on {when(e.sentAgainAt)} by {e.sentAgainBy}</span>}
                  </td>
                  <td>{KIND_LABEL[e.kind] ?? e.kind}</td>
                  <td>{e.schoolName ?? <span className="muted">None</span>}</td>
                  <td>{e.provider ?? <span className="muted">Not recorded</span>}</td>
                  <td><span className={statusChip(e.status)}>{e.status === "PENDING" ? "Pending" : e.status === "SENT" ? "Sent" : "Failed"}</span></td>
                  <td>
                    <div className="con-actions">
                      <button type="button" className="btn btn-light btn-sm" onClick={() => setOpen(e)}>
                        Open<span className="sr-only"> the email to {e.to}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {page?.more && (
        <div className="row">
          <button type="button" className="btn btn-light" onClick={more} disabled={loadingMore}>
            {loadingMore ? "Loading…" : "Show older emails"}
          </button>
        </div>
      )}
      {open && (
        <EmailDialog email={open} mailOn={page?.mailOn ?? true} onClose={() => setOpen(null)}
                     onSentAgain={(m) => { setOpen(null); onNotice(m); load(); }} />
      )}
    </section>
  );
}

/** One stored email, in a native modal dialog: its text, its code or link (logged), and Send again. */
function EmailDialog({ email, mailOn, onClose, onSentAgain }: {
  email: ConsoleEmail;
  mailOn: boolean;
  onClose: () => void;
  onSentAgain: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [detail, setDetail] = useState<ConsoleDetail | null>(null);
  const [secret, setSecret] = useState<{ secret: string; body: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const titleId = "email-" + email.id;

  useEffect(() => {
    dialog.current?.showModal();
    api<ConsoleDetail>("/api/v1/platform/emails/" + email.id).then(setDetail)
      .catch((e: unknown) => setError(message(e, "Quizplayo could not open this email.")));
  }, [email.id]);

  async function show() {
    setError(null);
    try {
      setSecret(await api<{ secret: string; body: string }>(`/api/v1/platform/emails/${email.id}/secret`, { method: "POST" }));
    } catch (e) {
      setError(message(e, "Quizplayo could not show the code or link."));
    }
  }

  async function copy() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret.secret);
      setCopied(true);
    } catch {
      setCopied(false);
      setError("Your browser didn't allow copying. Select the code or link and copy it yourself.");
    }
  }

  async function download(f: EmailFile) {
    setError(null);
    try {
      await downloadFile(`/api/v1/platform/emails/${email.id}/attachments/${f.id}`, f.name);
    } catch (e) {
      setError(message(e, `Quizplayo could not download "${f.name}".`));
    }
  }

  async function sendAgain() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ message: string }>(`/api/v1/platform/emails/${email.id}/send-again`, { method: "POST" });
      onSentAgain(r.message);
    } catch (e) {
      setError(message(e, "Quizplayo could not send it again."));
      setBusy(false);
    }
  }

  const code = email.kind.endsWith("_CODE");
  return (
    <dialog ref={dialog} className="email-dialog" aria-labelledby={titleId} onClose={onClose}>
      <div className="stack">
        <h2 id={titleId} className="con-dialog-title">{email.subject}</h2>
        <dl className="con-dl">
          {(["TO", "CC", "BCC"] as const).map((role) => {
            const list = (detail?.recipients ?? (role === "TO" ? [{ role, address: email.to, readAt: null }] : []))
              .filter((r) => r.role === role);
            return list.length === 0 ? null : (
              <div key={role}>
                <dt>{role === "TO" ? "To" : role === "CC" ? "CC" : "BCC"}</dt>
                <dd>
                  {list.map((r) => r.address + (r.readAt ? " (read " + when(r.readAt) + ")" : "")).join(", ")}
                </dd>
              </div>
            );
          })}
          <dt>From</dt><dd>{detail?.from ?? <span className="muted">Not recorded</span>}</dd>
          <dt>Reply-To</dt><dd>{detail?.replyTo ?? <span className="muted">Not recorded</span>}</dd>
          <dt>Provider</dt>
          <dd>
            {email.provider ?? <span className="muted">Not recorded</span>}
            {detail?.smtpHost && <span className="muted"> ({detail.smtpHost})</span>}
          </dd>
          <dt>Kind</dt><dd>{KIND_LABEL[email.kind] ?? email.kind}</dd>
          {email.schoolName && <><dt>School</dt><dd>{email.schoolName}</dd></>}
          <dt>Written</dt><dd>{when(email.createdAt)}</dd>
          <dt>Status</dt><dd><span className={statusChip(email.status)}>{statusText(email.status, email.error)}</span></dd>
          {email.sentAt && <><dt>Sent</dt><dd>{when(email.sentAt)}</dd></>}
        </dl>
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
        {detail === null && !error && <LoadingState rows={3} label="Opening the email" />}
        {detail !== null && <pre className="email-text">{secret ? secret.body : detail.body}</pre>}
        {detail !== null && detail.attachments.length > 0 && (
          <AttachmentList files={detail.attachments} label="Attachments" onDownload={download} />
        )}
        {email.hasSecret && !secret && (
          <button type="button" className="btn btn-light con-back" onClick={show}>
            Show the {code ? "code" : "link"}
          </button>
        )}
        {secret && (
          <div className="field">
            <label htmlFor={"secret-" + email.id}>{code ? "Code" : "Link"} (works until it expires)</label>
            <div className="con-link-row">
              <input id={"secret-" + email.id} type="text" readOnly value={secret.secret} onFocus={(e) => e.currentTarget.select()} />
              <button type="button" className="btn btn-primary" onClick={copy}>{copied ? "Copied" : "Copy"}</button>
            </div>
            <p className="hint" aria-live="polite">
              {copied ? "Copied. Pass it only to " + email.to + "." : "Pass it only to the person it's for."}
            </p>
          </div>
        )}
        {!mailOn && (
          <p className="hint" id={"again-" + email.id}>
            Mail is switched off on this server, so nothing can be emailed. Copy the code or link instead.
          </p>
        )}
        <div className="con-dialog-actions">
          <button type="button" className="btn btn-light" disabled={!mailOn || busy} onClick={sendAgain}
                  aria-describedby={!mailOn ? "again-" + email.id : undefined}>
            {busy ? "Sending…" : code || email.kind === "INVITATION" || email.kind === "WELCOME" || email.kind === "VERIFY_EMAIL"
              ? `Send a new ${code ? "code" : "link"}` : "Send again"}
          </button>
          <form method="dialog">
            <button type="submit" className="btn btn-primary" autoFocus>Close</button>
          </form>
        </div>
      </div>
    </dialog>
  );
}
