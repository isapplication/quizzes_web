"use client";

import Link from "next/link";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { nextFromUrl, Started, startTab } from "@/lib/auth";
import { PasswordInput } from "@/components/PasswordInput";
import { PublicShell } from "@/components/ui/SiteChrome";

type Mode = "password" | "code";

/**
 * Sign-in for teachers and admins with their Quizplayo account: email and password, or a 6-digit code sent to
 * the email. It opens the workspace they used last. Students sign in on their school's page instead.
 */
export default function SignIn() {
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quizplayo could not sign you in. Please try again.");
      setBusy(false);
      return;
    }
    setBusy(false);
  }

  const signIn = () => run(async () => {
    startTab(await api<Started>("/api/v1/auth/login/account", {
      method: "POST", body: { email, password, next: nextFromUrl() },
    }));
  });

  const sendCode = () => run(async () => {
    const r = await api<{ message: string }>("/api/v1/auth/login/account/code", { method: "POST", body: { email } });
    setCodeSent(true);
    setCode("");
    setNotice(r.message);
  });

  const verify = () => run(async () => {
    startTab(await api<Started>("/api/v1/auth/login/account/code/verify", {
      method: "POST", body: { email, code, next: nextFromUrl() },
    }));
  });

  function switchMode(m: Mode) {
    setMode(m);
    setCodeSent(false);
    setError(null);
    setNotice(null);
  }

  return (
    <PublicShell narrow>
      <div className="card stack auth-card pub-auth">
        <div className="pub-auth-head">
          <h1>Sign in</h1>
          <p>For teachers and school admins.</p>
        </div>

        {mode === "password" && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); signIn(); }}>
            <div className="field">
              <label htmlFor="in-email">Email</label>
              <input id="in-email" name="email" type="email" autoComplete="username" spellCheck={false} required
                     value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
            </div>
            <div className="field">
              <label htmlFor="in-pass">Password</label>
              <PasswordInput id="in-pass" value={password} onChange={setPassword} autoComplete="current-password" />
              <div className="pub-field-end">
                <button type="button" className="link-button pub-link" onClick={() => switchMode("code")}>
                  Forgot password?
                </button>
              </div>
            </div>
            <button className="btn btn-primary btn-block pub-submit" type="submit" disabled={busy}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
          </form>
        )}

        {mode === "code" && !codeSent && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); sendCode(); }}>
            <div className="field">
              <label htmlFor="in-code-email">Email</label>
              <input id="in-code-email" name="email" type="email" autoComplete="username" spellCheck={false} required
                     value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
              <p className="hint">
                Forgot your password, or never set one? We email you a 6-digit code that works for 10 minutes.
              </p>
            </div>
            <button className="btn btn-primary btn-block pub-submit" type="submit" disabled={busy || !email.trim()}>
              {busy ? "Sending…" : "Email me a code"}
            </button>
            <div className="pub-links pub-links-center">
              <button type="button" className="link-button pub-link" onClick={() => switchMode("password")}>
                Use my password instead
              </button>
            </div>
          </form>
        )}

        {mode === "code" && codeSent && (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); verify(); }}>
            {notice && <div className="alert">{notice}</div>}
            <div className="field">
              <label htmlFor="in-code">6-digit code for {email}</label>
              <input id="in-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required
                     value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))} placeholder="123456"
                     className="code-input" autoFocus />
            </div>
            <button className="btn btn-primary btn-block pub-submit" type="submit"
                    disabled={busy || code.replace(/\s/g, "").length !== 6}>
              {busy ? "Signing in…" : "Sign in"}
            </button>
            <div className="pub-links">
              <button type="button" className="link-button pub-link" onClick={() => setCodeSent(false)}>Use another email</button>
              <button type="button" className="link-button pub-link" disabled={busy} onClick={sendCode}>Send a new code</button>
            </div>
          </form>
        )}

        {error && <div className="alert alert-danger" role="alert">{error}</div>}

        <div className="stack pub-alt">
          <p>
            New to Quizplayo? <Link href="/sign-up/teacher">Sign up as a teacher</Link>
            <span className="pub-alt-sep" aria-hidden="true">·</span>
            <Link href="/sign-up/school">Sign up your school</Link>
          </p>
          <p className="pub-note-under">
            Student? <Link href="/#find-title">Find your school</Link> to sign in, or <Link href="/play">join a game with a PIN</Link>.
          </p>
        </div>
      </div>
    </PublicShell>
  );
}
