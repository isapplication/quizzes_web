"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { hostLink } from "@/lib/hostLink";

/**
 * Gap 60, for the teacher who started the game: make a link so a guest speaker or a substitute can run this one game without
 * an account. The link is shown here once; making another ends the old one. Only the teacher sees this.
 */
export function GuestHostLink({ pin }: { pin: string }) {
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function make() {
    setBusy(true);
    setMessage(null);
    try {
      const r = await api<{ key: string }>(`/api/v1/live/games/${pin}/guest-host`, { method: "POST", body: {} });
      setLink(hostLink(window.location.origin, pin, r.key));
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Quizplayo could not make the host link. Please try again.");
    }
    setBusy(false);
  }

  async function end() {
    setBusy(true);
    setMessage(null);
    try {
      await api(`/api/v1/live/games/${pin}/guest-host`, { method: "DELETE" });
      setLink(null);
      setMessage("The host link has ended.");
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Quizplayo could not end the host link. Please try again.");
    }
    setBusy(false);
  }

  async function copy() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Copied.");
    } catch {
      setMessage("Select the link and copy it.");
    }
  }

  return (
    <details className="gl-card gl-host-link">
      <summary>Let a guest host this game</summary>
      <p className="hint">
        Anyone with this link can run this one game from their own screen, with no account, until the game ends. Share it
        only with the person you choose. They cannot see your reports or anything else.
      </p>
      {link ? (
        <>
          <input type="text" readOnly value={link} aria-label="Host link" onFocus={(e) => e.currentTarget.select()} />
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="gl-quiet" onClick={copy}>Copy the link</button>
            <button type="button" className="gl-quiet" onClick={end} disabled={busy}>End the link</button>
          </div>
        </>
      ) : (
        <button type="button" className="gl-quiet" onClick={make} disabled={busy}>Make a host link</button>
      )}
      {message && <p role="status" className="hint">{message}</p>}
    </details>
  );
}
