"use client";

import { useEffect, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { isIndependent, isSchoolAdmin, useMe } from "@/lib/me";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { useSay } from "@/lib/say";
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
  const say = useSay();
  const me = useMe();
  const [data, setData] = useState<ScimOverview | null>(null);
  const [label, setLabel] = useState("");
  const [fresh, setFresh] = useState<ScimToken | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => api<ScimOverview>("/api/v1/admin/scim").then(setData)
    .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load these settings."));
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
    if (!window.confirm(say("Revoke \"{label}\"? Your identity provider stops working with it at once.", { label: t.label }))) return;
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
    return <div className="alert alert-danger">{say("Only a school's Quiz admins can set up provisioning.")}</div>;
  }
  if (!data) return error ? <div className="alert alert-danger" role="alert">{say.known(error)}</div> : <LoadingState rows={4} label={say("Loading these settings")} />;
  const address = scimUrl(typeof window === "undefined" ? "" : window.location.origin, data.path);

  return (
    <div className="stack adm-page">
      <PageHeader title={say("Provisioning (SCIM)")}
                  description={say("Optional. Let your identity provider add, update and switch off your students and teachers on its own.")} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}

      <section className="card stack" aria-labelledby="sc-how">
        <h2 id="sc-how">{say("What to enter in your identity provider")}</h2>
        <dl className="detail-grid">
          <dt>{say("SCIM base address")}</dt>
          <dd><code>{address}</code></dd>
          <dt>{say("Sign in with")}</dt>
          <dd>{say("A bearer token (make one below)")}</dd>
          <dt>{say("Each person")}</dt>
          <dd>{say.parts("{userName} is their ID in your system, {userType} is {student} or {teacher}. Classes still come from your roster.", { userName: <code>userName</code>, userType: <code>userType</code>,
            student: <code>student</code>, teacher: <code>teacher</code> })}</dd>
        </dl>
        <p className="muted">{say("People are only ever switched off, never deleted. School admins cannot be changed this way.")}</p>
      </section>

      <section className="card stack" aria-labelledby="sc-tokens">
        <h2 id="sc-tokens">{say("Tokens")}</h2>
        {fresh?.token && (
          <div className="alert alert-success" role="status">
            <strong>{say("Copy this token now. It is shown only once.")}</strong>
            <p><code className="adm-mono">{fresh.token}</code></p>
          </div>
        )}
        <form className="row" onSubmit={make}>
          <FloatingInput id="sc-label" label={say("Name")} type="text" value={label} maxLength={60}
                         onChange={(e) => setLabel(e.target.value)} />
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? say("Making…") : say("Make a token")}</button>
        </form>
        {data.tokens.length === 0 ? <p className="muted">{say("No tokens yet.")}</p> : (
          <ul className="stack">
            {data.tokens.map((t) => (
              <li key={t.tokenId} className="row">
                <span><strong>{t.label}</strong> <span className="muted">· {say.known(tokenState(t))}</span></span>
                {!t.revokedAt && <button className="btn btn-light" type="button" onClick={() => revoke(t)}>{say("Revoke")}</button>}
              </li>
            ))}
          </ul>
        )}
        <p className="muted">{say("{n} of 5 live tokens in use.", { n: liveTokens(data.tokens).length })}</p>
      </section>
    </div>
  );
}
