"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { Check } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { isIndependent, isSchoolAdmin, useMe } from "@/lib/me";
import { type AiSettings, providerModelText } from "@/lib/aiSettings";
import { GRADES, gradeLabel, gradesText, schoolStatus } from "@/lib/school";
import { useSay } from "@/lib/say";
import { pageTag } from "@/lib/pageTag";
import { ErrorState, LoadingState, PageHeader } from "@/components/ui/States";

interface Setup {
  school: {
    id: string;
    name: string;
    status: string;
    kind: "SCHOOL" | "INDEPENDENT";
    schoolCode: string | null;
    countryCode: string | null;
    city: string | null;
    planCode: string;
    theme: Record<string, string>;
    grades: number[];
  };
  signIn: { schoolPage: string | null };
  people: { classes: number; teachers: number; students: number; lastSyncedAt: string | null; done: boolean; fromPortal: boolean };
  grades: { grades: number[]; done: boolean };
  brandDone: boolean;
  live: boolean;
  dismissed: boolean;
  countries: Record<string, string>;
}

export default function SetupPage() {
  return (
    <AppFrame>
      <SchoolSetup />
    </AppFrame>
  );
}

/**
 * "Get started" for a school's admin: details, sign-in page, people, the school's grades. The school is live from the
 * start; every step is optional and the admin can skip the checklist.
 */
function SchoolSetup() {
  const say = useSay();
  const me = useMe();
  const [setup, setSetup] = useState<Setup | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [details, setDetails] = useState({ schoolCode: "", countryCode: "", city: "" });
  const [grades, setGrades] = useState<number[]>([]);
  const [saved, setSaved] = useState<string | null>(null);
  const [ai, setAi] = useState<AiSettings | null>(null);

  const show = useCallback((s: Setup) => {
    setSetup(s);
    setDetails({ schoolCode: s.school.schoolCode ?? "", countryCode: s.school.countryCode ?? "", city: s.school.city ?? "" });
    setGrades(s.grades.grades);
  }, []);

  useEffect(() => {
    if (!isSchoolAdmin(me)) return;
    api<Setup>("/api/v1/admin/setup")
      .then(show)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your school's setup."));
    // The optional AI step: done when the school has saved its AI provider's key. Not loading it only leaves the step open.
    api<AiSettings>("/api/v1/admin/ai").then(setAi).catch(() => setAi(null));
  }, [me, show]);

  async function run(step: string, path: string, method: string, body?: unknown) {
    setBusy(step);
    setError(null);
    setSaved(null);
    try {
      show(await api<Setup>(path, { method, body }));
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That did not work. Please try again.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  /** The grades go through the same call as the home page's first-landing picker, then the checklist reloads. */
  async function saveGrades() {
    setBusy("grades");
    setError(null);
    setSaved(null);
    try {
      await api("/api/v1/workspace/grades", { method: "POST", body: { grades } });
      show(await api<Setup>("/api/v1/admin/setup"));
      setSaved("Grades saved.");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save the grades. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  if (!isSchoolAdmin(me) || isIndependent(me)) {
    return <div className="alert alert-danger">{say("Only a school's IS Quiz admins can open this checklist.")}</div>;
  }
  if (!setup) {
    return error ? <ErrorState message={say.known(error)} /> : <LoadingState rows={5} label={say("Loading your school's setup")} />;
  }

  const s = setup.school;
  const status = schoolStatus(s.status);
  const swatches = ["--pc", "--sc", "--tc", "--fc", "--flc"].filter((v) => s.theme[v]);
  const doneCount = [true, true, setup.people.done, setup.grades.done, !!ai?.configured].filter(Boolean).length;

  return (
    <div className="stack">
      <PageHeader title={say("Get started with IS Quiz at {name}", { name: s.name })}
                  description={say("Your school is live. These steps are optional: do them now, later, or not at all.")}
                  action={
                    <div className="adm-header-actions">
                      <span className={"chip chip-" + status.tone}>{say.known(status.label)}</span>
                      <a className="btn btn-primary" href="/home">{say("Go to your home page")}</a>
                      <button className="btn btn-light" type="button" disabled={busy !== null}
                              onClick={async () => {
                                if (await run("dismiss", "/api/v1/admin/setup/dismiss", "POST", { dismissed: !setup.dismissed })) {
                                  setSaved(setup.dismissed ? "The checklist is back on your home page." : "Skipped. You can come back here from the Get started link at any time.");
                                }
                              }}>
                        {setup.dismissed ? say("Show this checklist again") : say("Skip the checklist for now")}
                      </button>
                    </div>
                  } />
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {saved && <div className="alert alert-success" role="status">{say.known(saved)}</div>}

      <p className="muted adm-steps-count">{say("{n} of 5 steps done", { n: doneCount })}</p>
      <ol className="steps adm-steps" aria-label={say("Setup steps")}>
        <Step n={1} done title={say("Your school")}>
          <div className="adm-school-line">
            <span>
              <strong>{s.name}</strong> ·{" "}
            {say.parts("set your logo, icon and colours in {link}", { link: <a href="/admin/brand">{say("Brand settings")}</a> })}
            </span>
            <span className="adm-swatches" role="img" aria-label={say("School colours")}>
              {swatches.map((v) => (
                <span key={say.known(v)} title={say.known(v)} className="adm-swatch" style={{ background: s.theme[v] }} />
              ))}
            </span>
          </div>
          <div className="form-grid">
            <div className="field">
              <FloatingInput id="schoolCode" label={say("School code")} type="text" value={details.schoolCode} maxLength={40}
                             onChange={(e) => setDetails({ ...details, schoolCode: e.target.value })} />
              <p className="hint">{say("Used in your school's sign-in link. Lower-case letters, digits and hyphens. Changing it stops the old link working.")}</p>
            </div>
            <FloatingSelect id="countryCode" label={say("Country")} value={details.countryCode}
                            onChange={(e) => setDetails({ ...details, countryCode: e.target.value })}>
              <option value="">{say("Not set")}</option>
              {Object.entries(setup.countries).map(([code, name]) => (
                <option key={code} value={code}>{name}</option>
              ))}
            </FloatingSelect>
            <FloatingInput id="city" label={say("City")} type="text" value={details.city} maxLength={100}
                           onChange={(e) => setDetails({ ...details, city: e.target.value })} />
          </div>
          <div>
            <button className="btn btn-secondary" type="button" disabled={busy !== null}
                    onClick={async () => {
                      if (await run("details", "/api/v1/admin/setup/school", "PUT", details)) setSaved("School details saved.");
                    }}>
              {busy === "details" ? say("Saving…") : say("Save details")}
            </button>
          </div>
        </Step>

        <Step n={2} done title={say("Sign-in")}>
          <p>
            {setup.people.fromPortal
              ? say("Your school's own system signs people in to IS Quiz. Nobody needs a second password.")
              : say("Teachers and admins sign in with their own IS Quiz account (their email); students sign in on your school's page with the username and password you give them.")}
          </p>
          <dl className="detail-grid">
            <dt>{say("Your school's sign-in page")}</dt>
            <dd>{setup.signIn.schoolPage ? <a href={setup.signIn.schoolPage}>{setup.signIn.schoolPage}</a> : say("Save a school code first.")}</dd>
            <dt>{say("Your school's own system")}</dt>
            <dd><a href="/admin/connected-system">{setup.people.fromPortal ? say("Connected: see its settings") : say("Connect it (optional)")}</a></dd>
            <dt>{say("Your LMS (LTI 1.3)")}</dt>
            <dd><a href="/admin/lti">{say("Connect it (optional)")}</a></dd>
          </dl>
          <EmailDomainsSetting />
        </Step>

        <Step n={3} done={setup.people.done} title={say("People and classes")}>
          {setup.people.fromPortal ? (
            <>
              <p>
                {say.parts("Copied from your school's system: {classes} classes, {teachers} teachers, {students} students.", { classes: <strong>{setup.people.classes}</strong>, teachers: <strong>{setup.people.teachers}</strong>,
              students: <strong>{setup.people.students}</strong> })}
                {setup.people.lastSyncedAt && <span className="muted">{" "}{say("Last copied {date}.", { date: new Date(setup.people.lastSyncedAt).toLocaleString(pageTag()) })}</span>}
              </p>
              <div>
                <button className="btn btn-secondary" type="button" disabled={busy !== null}
                        onClick={() => run("people", "/api/v1/admin/setup/roster-sync", "POST")}>
                  {busy === "people" ? say("Copying…") : setup.people.done ? say("Copy again") : say("Copy people now")}
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                {say.parts("{teachers} teachers, {students} students and {classes} classes so far. Add them one by one or from a CSV file. Students can also join live games with the game PIN.", {
              teachers: <strong>{setup.people.teachers}</strong>, students: <strong>{setup.people.students}</strong>, classes: <strong>{setup.people.classes}</strong> })}
              </p>
              <div>
                <a className="btn btn-secondary" href="/admin/people">{setup.people.done ? say("Manage people") : say("Add your people")}</a>
              </div>
            </>
          )}
        </Step>

        <Step n={4} id="grades" done={setup.grades.done} title={say("Grades")}>
          <p>
            {setup.grades.done
              ? <>{say("Your school teaches {grades}. Every teacher's home page shows ready-made quizzes for these grades from the IS Quiz library.", { grades: gradesText(setup.grades.grades) })}</>
              : <>{say("Choose the grades your school teaches. Every teacher's home page then shows ready-made quizzes for them from the IS Quiz library.")}</>}
          </p>
          <div className="checks">
            {GRADES.map((g) => {
              const on = grades.includes(g);
              return (
                <label key={g} className={on ? "on" : undefined}>
                  <input type="checkbox" checked={on}
                         onChange={() => setGrades(on ? grades.filter((x) => x !== g) : [...grades, g])} />
                  {g === 0 ? "K" : say("Grade {n}", { n: gradeLabel(g) })}
                </label>
              );
            })}
          </div>
          <div>
            <button className="btn btn-secondary" type="button" disabled={busy !== null || grades.length === 0}
                    onClick={saveGrades}>
              {busy === "grades" ? say("Saving…") : say("Save grades")}
            </button>
          </div>
          {setup.grades.done && (
            <p className="hint">
              {say.parts("Next, choose which courses each grade has at your school, and add your own, in {link}. Teachers tick their courses from that list only.", { link: <a href="/admin/courses">{say("Grades and courses")}</a> })}
            </p>
          )}
        </Step>

        <Step n={5} id="ai" done={!!ai?.configured} title={say("Set up AI")} optional>
          <p>
            {ai?.configured
              ? <>{say.parts("AI Studio, re-teach and class summaries use your school's own AI provider: {provider}.", { provider: <strong>{say.known(providerModelText(ai.provider, ai.model))}</strong> })}</>
              : <>{say("AI Studio, re-teach and class summaries use your school's own AI provider key (OpenAI, Anthropic Claude or another). Until you add one, AI is off for your teachers.")}</>}
          </p>
          <div>
            <a className="btn btn-secondary" href="/admin/ai">{ai?.configured ? say("AI settings") : say("Set up AI")}</a>
          </div>
        </Step>
      </ol>
    </div>
  );
}

/** One step of the checklist: a numbered marker (a check once done), joined to the next step by a line, and its card. */
function Step({ n, id, done = false, optional = false, title, children }: {
  n: number; id?: string; done?: boolean; optional?: boolean; title: string; children: React.ReactNode;
}) {
  const say = useSay();
  const headingId = useId();
  return (
    <li id={id} className={"step" + (done ? " done" : "")}>
      <span className="step-number" aria-hidden="true">{done ? <Check /> : n}</span>
      <section className="card stack" aria-labelledby={headingId}>
        <div className="adm-step-head">
          <h2 id={headingId}><span className="sr-only">{done ? say("Step {n}, done:", { n }) : say("Step {n}:", { n })}  </span>{say.known(title)}</h2>
          {optional && <span className="chip">{say("Optional")}</span>}
        </div>
        {children}
      </section>
    </li>
  );
}

interface Domains {
  domains: string[];
  yourDomain: string | null;
  canClaim: boolean;
  whyNot: string | null;
}

/** Teachers with a confirmed email on these domains are offered "Ask to join" (an admin still decides). */
function EmailDomainsSetting() {
  const say = useSay();
  const [d, setD] = useState<Domains | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Domains>("/api/v1/admin/email-domains").then(setD)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your email domains."));
  }, []);

  async function change(path: string, body?: unknown) {
    setError(null);
    try {
      setD(await api<Domains>(path, { method: "POST", body }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save that. Please try again.");
    }
  }

  return (
    <div className="adm-subsection">
      <h3>{say("Your school's email domain")}</h3>
      <p className="muted">{say("Teachers who sign up with an email on it see \"Is this your school? Ask to join\", and you accept or decline them under People.")}</p>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {d && (
        <>
          {d.domains.length > 0 ? (
            <ul className="workspace-list">
              {d.domains.map((x) => (
                <li key={x}>
                  <strong>@{x}</strong>
                  <button type="button" className="btn btn-light btn-sm" onClick={() => change("/api/v1/admin/email-domains/drop", { domain: x })}>{say("Remove")}<span className="sr-only"> @{x}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p>{say("None yet.")}</p>}
          {d.canClaim && d.yourDomain && (
            <div>
              <button type="button" className="btn btn-secondary" onClick={() => change("/api/v1/admin/email-domains/claim")}>{say("Add @{domain}", { domain: d.yourDomain })}
              </button>
            </div>
          )}
          {d.whyNot && <p className="hint">{say.known(d.whyNot)}</p>}
        </>
      )}
    </div>
  );
}
