"use client";

import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { LanguagePicker } from "@/components/LanguagePicker";
import { ProfileCard } from "@/components/ProfileCard";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { dirOf } from "@/lib/i18n";
import { type MyProfile, taglineKey } from "@/lib/profiles";
import { useLocale } from "@/lib/useLocale";

export default function MyProfilePage() {
  return (
    <AppFrame>
      <Mine />
    </AppFrame>
  );
}

/** The student's own profile: what others see, whether it is shared, and a tagline from the list. */
function Mine() {
  const { locale, setLocale, t } = useLocale({ applyToPage: false });
  const [saved, setSaved] = useState<MyProfile | null>(null);
  const [shared, setShared] = useState(false);
  const [tagline, setTagline] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  function show(p: MyProfile) {
    setSaved(p);
    setShared(p.shared);
    setTagline(p.tagline);
  }

  useEffect(() => {
    api<MyProfile>("/api/v1/profiles/mine").then(show)
      .catch((e: unknown) => setProblem(e instanceof ApiError ? e.message : ""));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setProblem(null);
    setDone(false);
    try {
      show(await api<MyProfile>("/api/v1/profiles/mine", { method: "PUT", body: { shared, tagline } }));
      setDone(true);
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : t("profileErrSave"));
    } finally {
      setBusy(false);
    }
  }

  if (!saved) {
    return problem === null ? <LoadingState rows={3} label={t("profileTitle")} /> : <ErrorState message={problem || t("profileErrLoad")} />;
  }
  const seen = saved.shared && !saved.hiddenByStaff;
  return (
    <div className="stack" style={{ maxWidth: 620, margin: "0 auto", width: "100%" }} lang={locale} dir={dirOf(locale)}>
      <LanguagePicker locale={locale} onChange={setLocale} label={t("language")} />
      <PageHeader crumbs={[{ href: "/home", label: t("profileBack") }]} title={t("profileTitle")}
                  description={t(saved.available ? "profileIntro" : "profileOnlyYou")} />
      {saved.available && saved.hiddenByStaff && <div className="alert alert-warning">{t("profileHidden")}</div>}
      {saved.available && saved.taglineReset && <div className="alert">{t("profileTaglineReset")}</div>}
      {saved.available && !saved.hiddenByStaff && (
        <p style={{ margin: 0 }}><strong>{t(saved.shared ? "profileIsShared" : "profileNotShared")}</strong></p>
      )}
      {saved.available && <h2 style={{ marginBottom: 0 }}>{t(seen ? "profilePreview" : "profilePreviewOff")}</h2>}
      <ProfileCard profile={{ ...saved.preview, tagline }} t={t} />
      {saved.available && (
        <form className="card stack" onSubmit={save}>
          <label className="check profile-share">
            <input type="checkbox" checked={shared} onChange={(e) => { setShared(e.target.checked); setDone(false); }} />
            <span>{t("profileShare")}</span>
          </label>
          <p className="muted" style={{ margin: 0 }}>{t("profileShareNote")}</p>
          <fieldset className="practice-choices profile-choices">
            <legend>{t("profileTagline")}</legend>
            {[null, ...saved.taglines].map((code) => {
              const words = code === null ? "profileNoTagline" as const : taglineKey(code);
              return words && (
                <label key={code ?? ""} className="check">
                  <input type="radio" name="tagline" checked={tagline === code} onChange={() => { setTagline(code); setDone(false); }} />
                  <span>{t(words)}</span>
                </label>
              );
            })}
          </fieldset>
          {problem && <div className="alert alert-danger" role="alert">{problem}</div>}
          <div role="status">{done && <div className="alert alert-success">{t("profileSaved")}</div>}</div>
          <div className="row">
            <button type="submit" className="btn btn-primary" aria-disabled={busy}>{t(busy ? "profileSaving" : "profileSave")}</button>
          </div>
        </form>
      )}
    </div>
  );
}
