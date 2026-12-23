"use client";

import { useEffect, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { CONSENT_CATEGORIES, type ConsentCategoryInfo, gamesList } from "@/lib/consentGames";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { LoadingState, PageHeader } from "@/components/ui/States";

export default function ConsentGamesPage() {
  return (
    <AppFrame>
      <ConsentGames />
    </AppFrame>
  );
}

/** The school's switch for one game category (consent-gated-games-plan.md C1.1). */
interface Settings {
  enabled: boolean;
  minGrade: number;
  maxGrade: number;
  selfConsentGrade: number;
}

const GRADES = Array.from({ length: 13 }, (_, g) => g);

/** "Kindergarten", "Grade 7": the same words the API uses when it refuses a game. */
function gradeWord(grade: number): string {
  return grade === 0 ? "Kindergarten" : "Grade " + grade;
}

/**
 * Consent games (consent-gated-games-plan.md C1.1): for each category, a school admin decides whether its games may be
 * hosted at all, which grades may play them, and from which grade a student may say yes for themselves. Below that
 * grade a parent must, and a teacher records it.
 *
 * Every switch is off for every school until someone here turns it on, and each category is switched by itself:
 * turning one on turns no other on. Nothing a teacher does can turn one on.
 */
function ConsentGames() {
  const say = useSay();
  const me = useMe();
  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">{say("Consent games are a choice for your school's Quiz admins.")}</div>;
  }
  return (
    <div className="stack">
      <PageHeader title={say("Consent games")}
                  description={say("Games your school switches on, and each student says yes to before they see them.")} />
      <p className="muted">{say("With a switch off, no teacher at your school can host those games. With it on, a student gets the game only once someone has said yes for them: the student themselves from the grade you choose, a parent through a teacher under it. A yes for one kind of game is not a yes for another.")}</p>
      {CONSENT_CATEGORIES.map((c) => <CategoryCard key={c.value} category={c} schoolName={me.school.name} />)}
    </div>
  );
}

/** One category's switch, grade window and self-consent grade. Each change is saved as it is made. */
function CategoryCard({ category, schoolName }: { category: ConsentCategoryInfo; schoolName: string }) {
  const say = useSay();
  const [data, setData] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const url = "/api/v1/admin/game-consent/" + category.value;
  const id = category.value.toLowerCase();

  useEffect(() => {
    api<Settings>(url).then(setData)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message
        : say("Quiz could not load the settings for {label}.", { label: category.label })));
  }, [url, category.label]);

  async function save(next: Settings) {
    setBusy(true);
    setSaved(false);
    setError(null);
    try {
      setData(await api<Settings>(url, { method: "PUT", body: next }));
      setSaved(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not save that.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-labelledby={id + "-title"}>
      <h2 id={id + "-title"} style={{ margin: 0 }}>{say.known(category.label)}</h2>
      <p className="muted" style={{ margin: 0 }}>{say.known(gamesList(category))}. {say.known(category.about)}</p>
      <p className="muted" style={{ margin: 0 }}>{say.known(category.withYes)} {say.known(category.withoutYes)}</p>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {!data && !error && <LoadingState rows={2} label={say("Loading the settings for {label}", { label: say.known(category.label) })} />}
      {data && (
        <>
          <label className="check">
            <input type="checkbox" checked={data.enabled} disabled={busy}
                   onChange={(e) => save({ ...data, enabled: e.target.checked })} />
            <span>{say("Teachers at {schoolName} may host {label}", { schoolName, label: say.known(category.label) })}</span>
          </label>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <label htmlFor={id + "-min-grade"}>{say("Grades that may play: from")}</label>
            <select id={id + "-min-grade"} value={data.minGrade} disabled={busy}
                    onChange={(e) => save({ ...data, minGrade: Number(e.target.value) })}>
              {GRADES.map((g) => <option key={g} value={g}>{say.known(gradeWord(g))}</option>)}
            </select>
            <label htmlFor={id + "-max-grade"}>{say("to")}</label>
            <select id={id + "-max-grade"} value={data.maxGrade} disabled={busy}
                    onChange={(e) => save({ ...data, maxGrade: Number(e.target.value) })}>
              {GRADES.map((g) => <option key={g} value={g}>{say.known(gradeWord(g))}</option>)}
            </select>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <label htmlFor={id + "-self-grade"}>{say("A student may say yes for themselves from")}</label>
            <select id={id + "-self-grade"} value={data.selfConsentGrade} disabled={busy}
                    onChange={(e) => save({ ...data, selfConsentGrade: Number(e.target.value) })}
                    aria-describedby={id + "-self-grade-hint"}>
              {GRADES.map((g) => <option key={g} value={g}>{say.known(gradeWord(g))}</option>)}
              <option value={13}>{say("Never: a parent always says yes")}</option>
            </select>
            <span id={id + "-self-grade-hint"} className="muted">{say("From this grade students choose on their own home page. Below it a parent says yes, and a teacher records it.")}</span>
          </div>
          {saved && <p className="muted" role="status">{say("Saved.")}</p>}
        </>
      )}
    </section>
  );
}
