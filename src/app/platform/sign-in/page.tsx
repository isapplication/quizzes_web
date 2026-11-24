"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Started, startTab } from "@/lib/auth";
import { PublicShell } from "@/components/ui/SiteChrome";

/**
 * The platform team's sign-in to the console: their email, then a 6-digit code sent to it. Only emails on the
 * console's allowlist get a code; every email gets the same answer, so the page never tells who is on the list.
 * No Quizplayo account or password is needed.
 */
export default function PlatformSignIn() {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quizplayo could not sign you in. Please try again.");
    }
    setBusy(false);
  }

  const sendCode = () => run(async () => {
    const r = await api<{ message: string }>("/api/v1/auth/login/platform", { method: "POST", body: { email } });
    setNotice(r.message);
    setCode("");
    setStep("code");
  });

  const verify = () => run(async () => {
    startTab(await api<Started>("/api/v1/auth/login/platform/verify", { method: "POST", body: { email, code } }));
  });

  return (
    <PublicShell narrow>
      <div className="card stack auth-card pub-auth">
        <div className="pub-auth-head">
          <h1>Platform console</h1>
          <p>
            For the Quizplayo platform team. Enter your email; we&apos;ll send you a 6-digit code.
          </p>
        </div>
        {step === "email" ? (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); sendCode(); }}>
            <div className="field">
              <label htmlFor="ps-email">Email</label>
              <input id="ps-email" type="email" autoComplete="email" spellCheck={false} required value={email} autoFocus
                     onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button className="btn btn-primary btn-block pub-submit" type="submit" disabled={busy || !email.trim()}>
              {busy ? "Sending…" : "Send me a code"}
            </button>
          </form>
        ) : (
          <form className="stack" onSubmit={(e) => { e.preventDefault(); verify(); }}>
            {notice && <div className="alert">{notice}</div>}
            <div className="field">
              <label htmlFor="ps-code">6-digit code for {email}</label>
              <input id="ps-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required
                     value={code} onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))} className="code-input"
                     placeholder="123456" autoFocus />
            </div>
            <button className="btn btn-primary btn-block pub-submit" type="submit"
                    disabled={busy || code.replace(/\s/g, "").length !== 6}>
              {busy ? "Signing in…" : "Open the console"}
            </button>
            <div className="pub-links">
              <button type="button" className="link-button pub-link" onClick={() => { setStep("email"); setError(null); }}>
                Use another email
              </button>
              <button type="button" className="link-button pub-link" disabled={busy} onClick={sendCode}>Send a new code</button>
            </div>
          </form>
        )}
        {error && <div className="alert alert-danger" role="alert">{error}</div>}
      </div>
    </PublicShell>
  );
}
