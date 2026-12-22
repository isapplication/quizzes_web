"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { ProfileCard } from "@/components/ProfileCard";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { dirOf, type Key, translate } from "@/lib/i18n";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { type Profile, type StaffView, STATE_TEXT } from "@/lib/profiles";
import { useLocale } from "@/lib/useLocale";

export default function ProfilePage() {
  return (
    <AppFrame>
      <OneProfile />
    </AppFrame>
  );
}

/**
 * One student's profile, for anyone at the school once it is shared. Someone who may not see it reads one
 * sentence, the same whatever the reason. The student's own staff also get their controls.
 */
function OneProfile() {
  const { userId } = useParams<{ userId: string }>();
  const me = useMe();
  const staff = isSchoolAdmin(me) || me.roles.includes("TEACHER");
  const chosen = useLocale({ applyToPage: false });
  // The language is remembered per browser: on a shared computer staff must not get the last student's.
  const locale = staff ? "en" : chosen.locale;
  const t = (key: Key, vars?: Record<string, string>) => translate(locale, key, vars);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const load = useCallback(() => {
    api<Profile>("/api/v1/profiles/students/" + encodeURIComponent(userId)).then(setProfile)
      .catch((e: unknown) => { setProfile(null); setProblem(e instanceof ApiError && e.status === 0 ? e.message : ""); });
  }, [userId]);
  useEffect(load, [load]);

  if (problem !== null) return <ErrorState message={problem || t("profileNotAvailable")} />;
  if (!profile) return <LoadingState rows={3} label="Loading the profile" />;
  return (
    <div className="stack" style={{ maxWidth: 620, margin: "0 auto", width: "100%" }}>
      <h1 className="sr-only">{profile.name}</h1>
      {!staff && <p style={{ margin: 0 }} lang={locale} dir={dirOf(locale)}><Link href="/home">{t("profileBack")}</Link></p>}
      <div lang={locale} dir={dirOf(locale)}><ProfileCard profile={profile} t={t} /></div>
      {staff && <StaffControls userId={userId} name={profile.name} onChanged={load} />}
    </div>
  );
}

/** The student's own staff see whether others can open the profile, and can hide it or take its tagline off; the student is told. */
function StaffControls({ userId, name, onChanged }: { userId: string; name: string; onChanged: () => void }) {
  const path = "/api/v1/profiles/students/" + encodeURIComponent(userId);
  const [view, setView] = useState<StaffView | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [notTheirs, setNotTheirs] = useState(false);
  const hide = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    api<StaffView>(path + "/staff").then(setView)
      .catch((e: unknown) => {
        // A teacher of other classes may look at a shared profile, but has nothing to manage here.
        if (e instanceof ApiError && e.status === 404) setNotTheirs(true);
        else setProblem(e instanceof ApiError ? e.message : "Quiz could not load who can see this profile.");
      });
  }, [path]);

  async function change(address: string, init: { method: string; body?: unknown }, said: string) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    setNote(null);
    try {
      setView(await api<StaffView>(path + address, init));
      setNote(said);
      // The tagline button goes away once used: keep the keyboard here rather than at the top of the page.
      hide.current?.focus();
      onChanged();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quiz could not change this profile. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (notTheirs) return null;
  return (
    <section className="card stack" aria-labelledby="profile-staff">
      <h2 id="profile-staff">For staff</h2>
      {view && <p style={{ margin: 0 }}>{STATE_TEXT[view.state]}</p>}
      {view?.state === "NO_CONSENT" && <p style={{ margin: 0 }}><Link href="/teacher/game-consent">Record a yes</Link></p>}
      <p className="muted" style={{ margin: 0 }}>
        {name} is told on their own profile page when you hide it or take the tagline off. Only staff can show it again.
      </p>
      {problem && <div className="alert alert-danger" role="alert">{problem}</div>}
      <div role="status">{note && <div className="alert alert-success">{note}</div>}</div>
      {view && (
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <button ref={hide} type="button" className="btn btn-secondary" aria-disabled={busy}
                  onClick={() => void change("/hidden", { method: "PUT", body: { hidden: !view.hidden } },
                    view.hidden ? "This profile is no longer hidden by staff." : "This profile is now hidden from other people at the school.")}>
            {view.hidden ? "Stop hiding this profile" : "Hide this profile"}
          </button>
          {view.hasTagline && (
            <button type="button" className="btn btn-secondary" aria-disabled={busy}
                    onClick={() => void change("/tagline", { method: "DELETE" }, "The tagline has been taken off.")}>
              Take the tagline off
            </button>
          )}
        </div>
      )}
      <p style={{ margin: 0 }}><Link href={"/teacher/reports/students/" + userId}>See {name}&apos;s report</Link></p>
    </section>
  );
}
