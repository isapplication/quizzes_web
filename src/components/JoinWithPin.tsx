"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { normalizePin } from "@/lib/pin";
import { useLocale } from "@/lib/useLocale";

/** "Joining a game?": the 6-digit PIN from the teacher's screen, then the game page. */
export function JoinWithPin() {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  // The landing page around this form is English, so only the form's own words follow the reader's language.
  const { t } = useLocale({ applyToPage: false });

  function join() {
    const clean = normalizePin(pin);
    if (!clean) {
      setError(t("pinProblem"));
      return;
    }
    router.push("/play?pin=" + clean);
  }

  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); join(); }}>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <label htmlFor="join-pin" className="sr-only">{t("gamePin")}</label>
        <input id="join-pin" type="text" inputMode="numeric" autoComplete="off" maxLength={7} placeholder={t("gamePin")}
               value={pin} onChange={(e) => { setPin(e.target.value.replace(/[^\d ]/g, "")); setError(null); }}
               className="code-input" style={{ flex: "1 1 160px" }} />
        <button className="btn btn-primary btn-big" type="submit">{t("join")}</button>
      </div>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
    </form>
  );
}
