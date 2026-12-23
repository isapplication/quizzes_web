"use client";

import { useEffect, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { mcpConfig } from "@/lib/assistantConfig";
import { isStaff, useMe } from "@/lib/me";
import { LoadingState, PageHeader } from "@/components/ui/States";
import { useSay } from "@/lib/say";
import { liveTokens, ScimToken, tokenProblem, tokenState } from "@/lib/scim";

export default function AssistantPage() {
  return (
    <AppFrame>
      <Assistant />
    </AppFrame>
  );
}

/**
 * Gap 61: a teacher lets their AI assistant (Claude Desktop and other MCP clients) read their own quizzes, read only. The
 * personal token is shown once, when it is made.
 */
function Assistant() {
  const say = useSay();
  const me = useMe();
  const [tokens, setTokens] = useState<ScimToken[] | null>(null);
  const [label, setLabel] = useState("");
  const [fresh, setFresh] = useState<ScimToken | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = () => api<ScimToken[]>("/api/v1/assistant-tokens").then(setTokens)
    .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load your tokens."));
  useEffect(() => {
    if (isStaff(me)) void load();
  }, [me]);

  async function make(e: React.FormEvent) {
    e.preventDefault();
    const problem = tokenProblem(label, tokens ?? []);
    if (problem) { setError(problem); return; }
    setBusy(true);
    setError(null);
    try {
      setFresh(await api<ScimToken>("/api/v1/assistant-tokens", { method: "POST", body: { label: label.trim() } }));
      setLabel("");
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That did not work. Please try again.");
    }
    setBusy(false);
  }

  async function revoke(t: ScimToken) {
    if (!window.confirm(say("Revoke \"{label}\"? The assistant using it stops working at once.", { label: t.label }))) return;
    setError(null);
    try {
      await api("/api/v1/assistant-tokens/" + t.tokenId, { method: "DELETE" });
      if (fresh?.tokenId === t.tokenId) setFresh(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That did not work. Please try again.");
    }
  }

  if (!isStaff(me)) return <div className="alert alert-danger">{say("Only teachers can connect an AI assistant.")}</div>;
  if (!tokens) return error ? <div className="alert alert-danger" role="alert">{say.known(error)}</div> : <LoadingState rows={3} label={say("Loading your tokens")} />;
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  return (
    <div className="stack">
      <PageHeader title={say("Connect an AI assistant")}
                  description={say("Let your AI assistant (Claude Desktop and others that use MCP) read your own quizzes. Read only.")} />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}

      <section className="card stack" aria-labelledby="as-how">
        <h2 id="as-how">{say("How it works")}</h2>
        <ol>
          <li>{say("Make a token below. It acts as you, can only list and read your own quizzes, and never sees students.")}</li>
          <li>{say.parts("Put the Quiz MCP server ({file}, one file, needs Node 20) where your assistant can run it.", { file: <code>{say("tools/mcp")}</code> })}</li>
          <li>{say("Add this to the assistant's MCP settings, with your token pasted where it says so:")}</li>
        </ol>
        <pre className="adm-mono" tabIndex={0} aria-label={say("Assistant settings")}>{mcpConfig(origin)}</pre>
        <p className="muted">{say("Answer keys are only sent when your assistant asks for them. Keep the token private, like a password.")}</p>
      </section>

      <section className="card stack" aria-labelledby="as-tokens">
        <h2 id="as-tokens">{say("Your tokens")}</h2>
        {fresh?.token && (
          <div className="alert alert-success" role="status">
            <strong>{say("Copy this token now. It is shown only once.")}</strong>
            <p><code className="adm-mono">{fresh.token}</code></p>
          </div>
        )}
        <form className="row" onSubmit={make}>
          <FloatingInput id="as-label" label={say("Name")} type="text" value={label} maxLength={60}
                         onChange={(e) => setLabel(e.target.value)} />
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? say("Making…") : say("Make a token")}</button>
        </form>
        {tokens.length === 0 ? <p className="muted">{say("No tokens yet.")}</p> : (
          <ul className="stack">
            {tokens.map((t) => (
              <li key={t.tokenId} className="row">
                <span><strong>{say.known(t.label)}</strong> <span className="muted">· {say.known(tokenState(t))}</span></span>
                {!t.revokedAt && <button className="btn btn-light" type="button" onClick={() => revoke(t)}>{say("Revoke")}</button>}
              </li>
            ))}
          </ul>
        )}
        <p className="muted">{say("{n} of 5 live tokens in use.", { n: liveTokens(tokens).length })}</p>
      </section>
    </div>
  );
}
