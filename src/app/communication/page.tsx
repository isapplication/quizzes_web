"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppFrame, COMMUNICATION_CHANGED } from "@/components/AppFrame";
import { api, ApiError, downloadFile } from "@/lib/api";
import { AttachmentList } from "@/components/AttachmentList";
import { EmailFile, Inbox, KIND_LABEL, Message, ownLink, statusChip, statusText, when } from "@/lib/communication";
import { ChevronDown, CircleCheck, Inbox as InboxIcon, Mail, Paperclip, TriangleAlert } from "lucide-react";
import { useSay } from "@/lib/say";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";

export default function CommunicationRoute() {
  return (
    <AppFrame>
      <Communication />
    </AppFrame>
  );
}

const LINK_WORDS: Record<string, string> = {
  WELCOME: "Confirm my email",
  VERIFY_EMAIL: "Confirm my email",
  INVITATION: "Open the invitation",
};

/**
 * The emails IS Quiz wrote to you, newest first, whether or not they were emailed: open one to read it (it is
 * marked read), use its link while it still works, or have it emailed again. Only your own are here.
 */
function Communication() {
  const say = useSay();
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  async function download(m: Message, f: EmailFile) {
    setError(null);
    try {
      await downloadFile(`/api/v1/communication/${m.id}/attachments/${f.id}`, f.name);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : say("IS Quiz could not download \"{name}\". Please try again.", { name: f.name }));
    }
  }

  const load = useCallback(() => {
    api<Inbox>("/api/v1/communication").then(setInbox)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your messages."));
  }, []);
  useEffect(load, [load]);

  async function more() {
    if (!inbox || inbox.messages.length === 0) return;
    setLoadingMore(true);
    try {
      const last = inbox.messages[inbox.messages.length - 1].createdAt;
      const r = await api<Inbox>("/api/v1/communication?before=" + encodeURIComponent(last));
      setInbox({ ...r, messages: [...inbox.messages, ...r.messages] });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load more messages.");
    }
    setLoadingMore(false);
  }

  async function opened(m: Message, open: boolean) {
    if (!open || m.read) return;
    try {
      await api(`/api/v1/communication/${m.id}/read`, { method: "POST" });
      setInbox((i) => i && { ...i, unread: Math.max(0, i.unread - 1),
        messages: i.messages.map((x) => (x.id === m.id ? { ...x, read: true } : x)) });
      window.dispatchEvent(new Event(COMMUNICATION_CHANGED));
    } catch {
      // Still readable; it stays unread until next time.
    }
  }

  async function emailAgain(m: Message) {
    setBusy(m.id);
    setError(null);
    setNotice(null);
    try {
      const r = await api<{ message: string }>(`/api/v1/communication/${m.id}/email-again`, { method: "POST" });
      setNotice(say.known(r.message));
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not send it again. Please try again.");
    }
    setBusy(null);
  }

  return (
    <div className="stack">
      <PageHeader title={say("Communication")}
                  description={say("Every email IS Quiz writes to you, kept here too. Sign-in codes aren't, since you've already signed in.")}
                  action={inbox && inbox.messages.length > 0
                    ? <span className={inbox.unread === 0 ? "chip" : "chip chip-new"} role="status">
                        {inbox.unread === 0 ? say("Nothing unread") : inbox.unread === 1 ? say("1 unread") : say("{unread} unread", { unread: inbox.unread })}
                      </span>
                    : undefined} />
      {inbox && !inbox.mailOn && (
        <div className="alert alert-warning" role="status">
          <TriangleAlert aria-hidden="true" />
          <span>{say("IS Quiz isn't sending emails on this server right now, so new messages arrive here only.")}</span>
        </div>
      )}
      {error && <ErrorState message={say.known(error)} />}
      {notice && <div className="alert alert-success" role="status"><CircleCheck aria-hidden="true" /><span>{say.known(notice)}</span></div>}
      {!inbox && !error && <LoadingState rows={4} label={say("Loading your messages")} />}
      {inbox && inbox.messages.length === 0 && (
        <EmptyState title={say("No messages yet")} icon={InboxIcon}>{say("Emails IS Quiz sends you show up here.")}</EmptyState>
      )}
      {inbox && inbox.messages.length > 0 && (
        <>
          <ul className="con-inbox" aria-label={say("Your messages, newest first")}>
            {inbox.messages.map((m) => {
              const link = ownLink(m.link);
              return (
                <li key={m.id} className={m.read ? "" : "unread"}>
                  <details onToggle={(e) => opened(m, (e.currentTarget as HTMLDetailsElement).open)}>
                    <summary>
                      <span className="con-inbox-dot" aria-hidden="true" />
                      <span className="con-inbox-subject">{m.read ? "" : <span className="sr-only">{say("Unread:")}{" "}</span>}{m.subject}</span>
                      <span className="con-inbox-when">{when(m.createdAt, say.tag)}</span>
                      <ChevronDown className="con-inbox-chevron" aria-hidden="true" />
                      <span className="con-inbox-meta">
                        <span>{say.known(KIND_LABEL[m.kind] ?? m.kind)}</span>
                        {m.schoolName && <span>· {m.schoolName}</span>}
                        {m.attachments.length > 0 && (
                          <span><Paperclip className="inline-icon" aria-hidden="true" />{m.attachments.length === 1 ? say("1 attachment") : say("{n} attachments", { n: m.attachments.length })}</span>
                        )}
                        <span className={statusChip(m.status)}>{statusText(m.status, null, say)}</span>
                      </span>
                    </summary>
                    <div className="con-inbox-body">
                      <pre className="email-text">{m.body}</pre>
                      {m.attachments.length > 0 && (
                        <AttachmentList files={m.attachments} label={say("Attachments of {subject}", { subject: m.subject })}
                                        onDownload={(f) => download(m, f)} />
                      )}
                      <div className="row con-tight">
                        {link && <Link className="btn btn-primary" href={link}>{say.known(LINK_WORDS[m.kind] ?? "Open the link")}</Link>}
                        {inbox.mailOn && m.status !== "PENDING" && (
                          <button type="button" className="btn btn-light" disabled={busy === m.id} onClick={() => emailAgain(m)}>
                            <Mail aria-hidden="true" />{busy === m.id ? say("Sending…") : say("Email me this again")}
                          </button>
                        )}
                      </div>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
          {inbox.more && (
            <div className="row">
              <button type="button" className="btn btn-light" onClick={more} disabled={loadingMore}>
                {loadingMore ? say("Loading…") : say("Show older messages")}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
