"use client";

import Link from "next/link";
import { FloatingInput } from "@/components/ui/FloatingField";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Started, startTab } from "@/lib/auth";
import { isStaff, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { PasswordInput } from "@/components/PasswordInput";

interface Suggestion {
  tenantId: string;
  name: string;
  city: string | null;
  request: "PENDING" | "DECLINED" | null;
}

interface Suggestions {
  verified: boolean;
  domain: string | null;
  schools: Suggestion[];
}

const DISMISSED = "isquiz:join-dismissed";

function useSuggestions(enabled: boolean) {
  const [data, setData] = useState<Suggestions | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled) return;
    api<Suggestions>("/api/v1/join-requests/suggestions").then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not look for your school."));
  }, [enabled]);
  return { data, setData, error };
}

async function askToJoin(s: Suggestion, message: string): Promise<string | null> {
  try {
    await api("/api/v1/join-requests", { method: "POST", body: { tenantId: s.tenantId, message: message || null } });
    return null;
  } catch (e) {
    return e instanceof ApiError ? e.message : "IS Quiz could not send your request. Please try again.";
  }
}

/** "Join a school" on the workspaces page: schools that claimed the account's email domain, with "Ask to join". */
export function JoinSchools({ inSchools = false }: { inSchools?: boolean }) {
  const say = useSay();
  const { data, setData, error } = useSuggestions(true);
  const [message, setMessage] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  if (error) return <div className="alert alert-danger" role="alert">{say.known(error)}</div>;
  if (!data) return <p className="muted pub-flush" role="status">{say("Looking for your school…")}</p>;
  if (!data.verified) {
    return <div className="alert">{say.parts("Confirm your email first (use the link we sent you; it's also in {link}). Then schools that use your email's domain show here.", { link: <a href="/communication">{say("Communication")}</a> })}</div>;
  }
  if (data.schools.length === 0) {
    return (
      <p className="pub-flush">
        {say.parts(inSchools ? "No other school on IS Quiz uses {domain} that you're not part of already. Ask your school's IS Quiz admin to invite you." : "No school on IS Quiz uses {domain} yet. Ask your school's IS Quiz admin to invite you.", { domain: <strong>@{data.domain}</strong> })}
      </p>
    );
  }

  async function ask(s: Suggestion) {
    setProblem(null);
    const p = await askToJoin(s, message);
    if (p) setProblem(p);
    else setData({ ...data!, schools: data!.schools.map((x) => x.tenantId === s.tenantId ? { ...x, request: "PENDING" } : x) });
  }

  return (
    <div className="stack">
      <FloatingInput id="join-message" label={say("A note for the school's admins (optional)")} type="text"
                     maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)}
                     />
      <ul className="workspace-list">
        {data.schools.map((s) => (
          <li key={s.tenantId}>
            <div><strong>{s.name}</strong>{s.city && <span className="muted"> · {s.city}</span>}</div>
            {s.request === "PENDING" ? <span className="chip">{say("Asked: waiting for its admins")}</span>
              : s.request === "DECLINED" ? <span className="chip chip-warn">{say("Its admins declined")}</span>
              : <button type="button" className="btn btn-primary" onClick={() => ask(s)}>{say("Ask to join")}</button>}
          </li>
        ))}
      </ul>
      {problem && <div className="alert alert-danger" role="alert">{say.known(problem)}</div>}
    </div>
  );
}

/** On the dashboard: "Is <school> your school?" for a confirmed email on a school's domain, until dismissed. */
export function JoinSuggestion() {
  const say = useSay();
  const me = useMe();
  const enabled = !!me.account?.verified && isStaff(me);
  const { data, setData } = useSuggestions(enabled);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [asked, setAsked] = useState<string | null>(null);

  useEffect(() => {
    try {
      setDismissed(JSON.parse(localStorage.getItem(DISMISSED) ?? "[]"));
    } catch {
      setDismissed([]);
    }
  }, []);

  if (asked) return <div className="alert alert-success" role="status">{say.known(asked)}</div>;
  const s = data?.schools.find((x) => x.request === null && !dismissed.includes(x.tenantId));
  if (!enabled || !s) return null;

  function dismiss() {
    const next = [...dismissed, s!.tenantId];
    setDismissed(next);
    try {
      localStorage.setItem(DISMISSED, JSON.stringify(next));
    } catch {
      // Only hidden for now.
    }
  }

  async function ask() {
    setProblem(null);
    const p = await askToJoin(s!, "");
    if (p) {
      setProblem(p);
    } else {
      setData({ ...data!, schools: data!.schools.map((x) => x.tenantId === s!.tenantId ? { ...x, request: "PENDING" } : x) });
      setAsked(say("Asked to join {name}. Its admins will decide; you'll get an email when they accept.", { name: s!.name }));
    }
  }

  return (
    <div className="alert home-callout" role="region" aria-label={say("Your school on IS Quiz")}>
      <span>{say.parts("Is {school} your school? It uses {domain} on IS Quiz.", { school: <strong>{s.name}</strong>, domain: <strong>@{data!.domain}</strong> })}
        {problem && <><br /><span role="alert">{say.known(problem)}</span></>}</span>
      <span className="row pub-tight">
        <button type="button" className="btn btn-primary" onClick={ask}>{say("Ask to join")}</button>
        <button type="button" className="btn btn-light" onClick={dismiss}>{say("Not my school")}</button>
      </span>
    </div>
  );
}

/**
 * On the dashboard of a teacher who came from their school's own system, when their school email already has a
 * confirmed IS Quiz account: link the two by proving the account once (its password, or a code by email).
 */
export function LinkAccountOffer() {
  const say = useSay();
  const me = useMe();
  const enabled = !me.account && isStaff(me);
  const [offer, setOffer] = useState<{ offer: boolean; email: string | null } | null>(null);
  const [linkToken, setLinkToken] = useState<string | null>(null);
  const [mode, setMode] = useState<"password" | "code">("password");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    api<{ offer: boolean; email: string | null }>("/api/v1/account-link").then(setOffer).catch(() => setOffer(null));
  }, [enabled]);

  if (!enabled || !offer?.offer) return null;

  async function start() {
    setBusy(true);
    setError(null);
    try {
      setLinkToken((await api<{ linkToken: string }>("/api/v1/account-link/start", { method: "POST" })).linkToken);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not start linking. Please try again.");
    }
    setBusy(false);
  }

  async function sendCode() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ message: string }>("/api/v1/account-link/code", { method: "POST", body: { linkToken } });
      setMode("code");
      setNotice(r.message);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not send the code. Please try again.");
    }
    setBusy(false);
  }

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const r = await api<Started>("/api/v1/account-link/confirm", {
        method: "POST", body: mode === "code" ? { linkToken, code } : { linkToken, password },
      });
      startTab(r);
    } catch (e) {
      if (e instanceof ApiError && e.code === "link_expired") setLinkToken(null);
      setError(e instanceof ApiError ? e.message : "IS Quiz could not link your account. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="card stack" role="region" aria-label={say("Link your IS Quiz account")}>
      <p>
        {say.parts("You already have an IS Quiz account with {email}. Link it to {school} to switch between them without signing in again.", { email: <strong>{offer.email}</strong>, school: me.school.name })}
      </p>
      {!linkToken ? (
        <div className="row"><button type="button" className="btn btn-primary" disabled={busy} onClick={start}>{say("Link my account")}</button></div>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); confirm(); }}>
          {notice && <div className="alert alert-success">{say.known(notice)}</div>}
          {mode === "password" ? (
            <div className="field">
              <label htmlFor="link-password">{say("Your IS Quiz password")}</label>
              <PasswordInput id="link-password" value={password} onChange={setPassword} autoComplete="current-password" />
            </div>
          ) : (
            <FloatingInput id="link-code" label={say("The 6-digit code")} type="text" inputMode="numeric"
                           autoComplete="one-time-code" maxLength={6} required
                           value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          )}
          <div className="row pub-tight">
            <button type="submit" className="btn btn-primary" disabled={busy || (mode === "password" ? !password : code.length !== 6)}>
              {busy ? say("Linking…") : say("Link")}
            </button>
            {mode === "password" && (
              <button type="button" className="btn btn-light" disabled={busy} onClick={sendCode}>{say("Email me a code instead")}</button>
            )}
          </div>
        </form>
      )}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      <p className="hint pub-flush">{say.parts("Changed your mind later? Leave the school under {link}.", { link: <Link href="/workspaces">{say("Your workspaces")}</Link> })}</p>
    </div>
  );
}
