"use client";

import { myGroups } from "@/lib/classGroups";
import { pageTag } from "@/lib/pageTag";
import { useCallback, useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { CONSENT_CATEGORIES, type ConsentCategory, consentCategory, gamesList } from "@/lib/consentGames";
import { useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";

export default function GameConsentPage() {
  return (
    <AppFrame>
      <GameConsent />
    </AppFrame>
  );
}

/** How many prizes the class has earned and opened: two counts, never who or what. */
function PrizeCount({ classCode }: { classCode: string }) {
  const say = useSay();
  const [count, setCount] = useState<{ earned: number; opened: number } | null>(null);
  useEffect(() => {
    api<{ earned: number; opened: number }>("/api/v1/prizes/classes/" + encodeURIComponent(classCode)).then(setCount).catch(() => undefined);
  }, [classCode]);
  if (!count) return null;
  return <p>{say.parts("Prizes in this class: {earned} earned, {opened} opened.", { earned: <strong>{count.earned}</strong>, opened: <strong>{count.opened}</strong> })}</p>;
}

/** One student of the class, with whether someone has said yes for them (consent-gated-games-plan.md C1.2). */
interface StudentConsent {
  userId: string;
  name: string;
  grade: number | null;
  consented: boolean;
  /** "PARENT" or "SELF"; absent when nobody has said yes. */
  source: string | null;
  recordedAt: string | null;
  /** Whether this student's grade reaches the school's self-consent grade. */
  selfConsentAllowed: boolean;
}

/**
 * Recording a student's yes for one kind of consent game (consent-gated-games-plan.md C1.2). A teacher records what a
 * parent told them, or what a student old enough to decide said; either can be taken back here at any time, and taking
 * it back never deletes the record that it was there.
 *
 * A yes belongs to one kind of game: a yes for the Combat games is not a yes for the collect-and-take games or for the
 * deduction games (Fossil Hunt and Trust No One), so the list is loaded again whenever the kind changes.
 *
 * Nothing on this page changes a student's points, their report or what their classmates see. A student with no yes
 * plays every question of the game; only their own device looks different, and only their own device is told.
 */
function GameConsent() {
  const say = useSay();
  const me = useMe();
  const [category, setCategory] = useState<ConsentCategory>(CONSENT_CATEGORIES[0].value);
  const info = consentCategory(category);
  const [classCode, setClassCode] = useState("");
  const [students, setStudents] = useState<StudentConsent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const firstGroup = myGroups(me)[0]?.code;
  useEffect(() => {
    if (firstGroup) setClassCode((c) => c || firstGroup);
  }, [firstGroup]);

  const load = useCallback(async (code: string) => {
    setStudents(null);
    setError(null);
    try {
      setStudents(await api<StudentConsent[]>("/api/v1/game-consent/" + category + "/classes/" + encodeURIComponent(code)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not load this class.");
    }
  }, [category]);

  // The class or the kind of game changed: a yes is per kind, so the list is read again.
  useEffect(() => {
    if (classCode) void load(classCode);
  }, [classCode, load]);

  async function record(s: StudentConsent, source: "PARENT" | "SELF") {
    setBusy(s.userId);
    setError(null);
    try {
      await api("/api/v1/game-consent/" + category + "/students/" + encodeURIComponent(s.userId), { method: "PUT", body: { source } });
      await load(classCode);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not record that.");
    } finally {
      setBusy(null);
    }
  }

  async function revoke(s: StudentConsent) {
    if (!window.confirm(say("Take back the yes for {name} for {label}? They will still play every question.", { name: s.name, label: say.known(info.label) }))) return;
    setBusy(s.userId);
    setError(null);
    try {
      await api("/api/v1/game-consent/" + category + "/students/" + encodeURIComponent(s.userId), { method: "DELETE" });
      await load(classCode);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not take that back.");
    } finally {
      setBusy(null);
    }
  }

  if (me.classes.length === 0) {
    return <EmptyState title={say("No classes yet")}>{say("A yes for a consent game is recorded class by class, and you have no class yet.")}</EmptyState>;
  }

  return (
    <div className="stack">
      <PageHeader title={say("Consent games: who has said yes")}
                  description={say("Games a student sees only once someone has said yes for them. A yes is for one kind of game.")} />
      <p className="muted">{say("Record a yes here when a parent tells you, or when a student old enough to decide for themselves says so. Those students can also say yes themselves, under My yes or no on their home page. A yes can be taken back at any time, by you or by the student. If you take it back, only staff can put it back. A yes for one kind of game is not a yes for another.")}</p>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <label htmlFor="consent-category" style={{ fontWeight: 600 }}>{say("Kind of game")}</label>
        <select id="consent-category" value={category} aria-describedby="consent-category-about"
                onChange={(e) => setCategory(consentCategory(e.target.value).value)}>
          {CONSENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{say.known(c.label)}</option>)}
        </select>
        <label htmlFor="consent-class" style={{ fontWeight: 600 }}>{say("Group")}</label>
        <select id="consent-class" value={classCode} onChange={(e) => setClassCode(e.target.value)}>
          {myGroups(me).map((g) => <option key={g.code} value={g.code}>{g.name}</option>)}
        </select>
      </div>
      <p id="consent-category-about" className="muted">
        {say.known(info.label)}: {say.known(gamesList(info))}. {info.covers && <>{say.known(info.covers)} </>}{say.known(info.withYes)} {say.known(info.withoutYes)}
      </p>
      {category === "RANDOM_REWARD" && classCode && <PrizeCount key={classCode} classCode={classCode} />}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {!students && !error && <LoadingState label={say("Loading the class")} />}
      {students && students.length === 0 && <EmptyState title={say("No students yet")}>{say("This class has no students yet.")}</EmptyState>}
      {students && students.length > 0 && (
        <ul className="card stack" style={{ listStyle: "none", margin: 0, padding: "12px 16px", gap: 10 }}>
          {students.map((s) => (
            <li key={s.userId} className="row" style={{ gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <span style={{ fontWeight: 600 }}>{s.name}</span>
              <span className="muted">{s.grade === null ? say("No grade") : s.grade === 0 ? say("Kindergarten") : say("Grade {grade}", { grade: s.grade })}</span>
              <span className="spacer" style={{ flex: 1 }} />
              {s.consented ? (
                <>
                  <span className="muted" role="status">{s.source === "SELF" ? say("Yes, from the student") : say("Yes, from a parent")}
                    {s.recordedAt && <>{" "}{say("on {recordedAt}", { recordedAt: new Date(s.recordedAt).toLocaleDateString(pageTag()) })}</>}
                  </span>
                  <button type="button" className="btn btn-light" disabled={busy === s.userId} onClick={() => revoke(s)}
                          aria-label={say("Take back the yes for {name} for {label}", { name: s.name, label: say.known(info.label) })}>{say("Take it back")}</button>
                </>
              ) : (
                <>
                  <span className="muted">{say("Not yet")}</span>
                  <button type="button" className="btn btn-secondary" disabled={busy === s.userId}
                          onClick={() => record(s, "PARENT")} aria-label={say("A parent said yes for {name} for {label}", { name: s.name, label: say.known(info.label) })}>{say("A parent said yes")}</button>
                  {s.selfConsentAllowed && (
                    <button type="button" className="btn btn-secondary" disabled={busy === s.userId}
                            onClick={() => record(s, "SELF")} aria-label={say("{name} said yes for themselves for {label}", { name: s.name, label: say.known(info.label) })}>{say("The student said yes")}</button>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
