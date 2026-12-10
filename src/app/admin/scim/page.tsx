"use client";

import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { isIndependent, isSchoolAdmin, useMe } from "@/lib/me";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { liveTokens, ScimOverview, ScimToken, scimUrl, tokenProblem, tokenState } from "@/lib/scim";

export default function ScimPage() {
  return (
    <AppFrame>
      <Scim />
    </AppFrame>
  );
}

/**
 * The school admin lets the school's identity provider (Entra ID, Okta, Google Workspace and the like) add, update and switch
 * off students and teachers by itself (SCIM 2.0). A token is shown once, when it is made.
 */
function Scim() {
  const me = useMe();
  const [data, setData] = useState<ScimOverview | null>(null);
  const [label, setLabel] = useState("");
  const [fresh, setFresh] = useState<ScimToken | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => api<ScimOverview>("/api/v1/admin/scim").then(setData)
    .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quizplayo could not load these settings."));
  useEffect(() => {
    if (isSchoolAdmin(me) && !isIndependent(me)) void load();
  }, [me]);

  async function make(e: React.FormEvent) {
    e.preventDefault();
    const problem = data ? tokenProblem(label, data.tokens) : null;
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError(null);
    try {
      setFresh(await api<ScimToken>("/api/v1/admin/scim/tokens", { method: "POST", body: { label: label.trim() } }));
      setLabel("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That did not work. Please try again.");
    }
    setBusy(false);
  }

  async function revoke(t: ScimToken) {
    if (!window.confirm("Revoke \"" + t.label + "\"? Your identity provider stops working with it at once.")) return;
    setError(null);
    try {
      await api("/api/v1/admin/scim/tokens/" + t.tokenId, { method: "DELETE" });
      if (fresh?.tokenId === t.tokenId) setFresh(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That did not work. Please try again.");
    }
  }

  if (!isSchoolAdmin(me) || isIndependent(me)) {
    return <div className="alert alert-danger">Only a school&apos;s Quizplayo admins can set up provisioning.</div>;
  }
  if (!data) return error ? <div className="alert alert-danger" role="alert">{error}</div> : <LoadingState rows={4} label="Loading these settings" />;
  const address = scimUrl(typeof window === "undefined" ? "" : window.location.origin, data.path);

  return (
    <div className="stack adm-page">
      <PageHeader title="Provisioning (SCIM)"
                  description="Optional. Let your identity provider add, update and switch off your students and teachers on its own." />
      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      <section className="card stack" aria-labelledby="sc-how">
        <h2 id="sc-how">What to enter in your identity provider</h2>
        <dl className="adm-dl">
          <dt>SCIM base address</dt>
          <dd><code>{address}</code></dd>
          <dt>Sign in with</dt>
          <dd>A bearer token (make one below)</dd>
          <dt>Each person</dt>
          <dd><code>userName</code> is their ID in your system, <code>userType</code> is <code>student</code> or <code>teacher</code>. Classes still come from your roster.</dd>
        </dl>
        <p className="muted">People are only ever switched off, never deleted. School admins cannot be changed this way.</p>
      </section>

      <section className="card stack" aria-labelledby="sc-tokens">
        <h2 id="sc-tokens">Tokens</h2>
        {fresh?.token && (
          <div className="alert alert-success" role="status">
            <strong>Copy this token now. It is shown only once.</strong>
            <p><code className="adm-mono">{fresh.token}</code></p>
          </div>
        )}
        <form className="row" onSubmit={make}>
          <div className="field">
            <label htmlFor="sc-label">Name</label>
            <input id="sc-label" value={label} maxLength={60} onChange={(e) => setLabel(e.target.value)} placeholder="For example: Directory sync" />
          </div>
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Making…" : "Make a token"}</button>
        </form>
        {data.tokens.length === 0 ? <p className="muted">No tokens yet.</p> : (
          <ul className="stack">
            {data.tokens.map((t) => (
              <li key={t.tokenId} className="row">
                <span><strong>{t.label}</strong> <span className="muted">· {tokenState(t)}</span></span>
                {!t.revokedAt && <button className="btn btn-light" type="button" onClick={() => revoke(t)}>Revoke</button>}
              </li>
            ))}
          </ul>
        )}
        <p className="muted">{liveTokens(data.tokens).length} of 5 live tokens in use.</p>
      </section>
    </div>
  );
}
