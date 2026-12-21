"use client";

import { Ban, CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { AiCeilings } from "@/components/AiCeilings";
import { AiConsole } from "@/components/AiConsole";
import { EmailConsole } from "@/components/EmailConsole";
import { EmailTemplates } from "@/components/EmailTemplates";
import { IntegrationsConsole } from "@/components/IntegrationsConsole";
import { PlatformPeople } from "@/components/PlatformPeople";
import { LibraryConsole } from "@/components/LibraryConsole";
import { LocationSettings } from "@/components/LocationSettings";
import { ThemeSettings } from "@/components/ThemeSettings";
import { LtiApprovals } from "@/components/LtiApprovals";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError } from "@/lib/api";
import { useMe } from "@/lib/me";
import { countryName, schoolStatus } from "@/lib/school";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { EmptyState, LoadingState, PageHeader, StatusCard } from "@/components/ui/States";

interface Workspace {
  id: string;
  name: string;
  kind: "SCHOOL" | "INDEPENDENT";
  status: string;
  schoolCode: string | null;
  countryCode: string | null;
  city: string | null;
  planCode: string;
  createdAt: string;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerVerified: boolean;
}

interface SignUpDay {
  day: string;
  teachers: number;
  schools: number;
}

type Tab = "workspaces" | "people" | "sign-ups" | "lms" | "library" | "ai" | "emails" | "integrations" | "settings";

const TABS: { id: Tab; label: string }[] = [
  { id: "workspaces", label: "Schools and teachers" },
  { id: "people", label: "People" },
  { id: "sign-ups", label: "Sign-ups" },
  { id: "lms", label: "LMS registrations" },
  { id: "library", label: "Library" },
  { id: "ai", label: "AI use" },
  { id: "emails", label: "Emails" },
  { id: "integrations", label: "Integrations" },
  { id: "settings", label: "Settings" },
];

export default function PlatformPage() {
  return (
    <AppFrame wide>
      <PlatformConsole />
    </AppFrame>
  );
}

/**
 * The platform console: every school and teacher that signed up (no review: anyone starts at once), sign-ups per
 * day, and stepping in by suspending or closing a workspace. The Quiz API checks the allowlist on every call.
 */
function PlatformConsole() {
  const me = useMe();
  const [tab, setTab] = useState<Tab>("workspaces");

  // The tab is in the address (?tab=people…), so a person's page in People can be opened from a bookmark.
  useEffect(() => {
    const open = () => {
      const t = new URLSearchParams(window.location.search).get("tab");
      setTab(TABS.some((x) => x.id === t) ? (t as Tab) : "workspaces");
    };
    open();
    window.addEventListener("popstate", open);
    return () => window.removeEventListener("popstate", open);
  }, []);
  const [plans, setPlans] = useState<string[]>([]);
  const [mailOn, setMailOn] = useState(true);
  const [emailView, setEmailView] = useState<"sent" | "templates">("sent");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!me.platformTeam) return;
    api<{ plans: string[]; mailOn?: boolean }>("/api/v1/platform/options")
      .then((o) => { setPlans(o.plans); setMailOn(o.mailOn !== false); })
      .catch((e: unknown) => setError(message(e)));
  }, [me.platformTeam]);

  if (!me.platformTeam) {
    return (
      <StatusCard tone="problem" title="Platform team only"
                  actions={[{ label: "Sign in to the platform console", href: "/platform/sign-in", primary: true }]}>
        This page is for the IS Quiz platform team.
      </StatusCard>
    );
  }

  return (
    <div className="stack">
      <PageHeader title="Platform console"
                  description="Every school and teacher, their people, sign-ups, LMS approvals, the shared library, emails, AI use and settings." />
      <div className="tabs con-tabs" role="tablist" aria-label="Console sections">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? "active" : undefined}
                  onClick={(e) => {
                    e.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
                    setTab(t.id);
                    setNotice(null);
                    setError(null);
                    window.history.pushState(null, "", window.location.pathname + "?tab=" + t.id);
                  }}>
            {t.label}
          </button>
        ))}
      </div>
      {!mailOn && (
        <div className="alert alert-warning">
          <TriangleAlert aria-hidden="true" />
          <span>
            Emails are switched off on this server: every email is stored, not sent. Read them, and copy their codes or
            links, in the Emails tab.
          </span>
        </div>
      )}
      {error && <div className="alert alert-danger" role="alert"><CircleAlert aria-hidden="true" /><span>{error}</span></div>}
      {notice && <div className="alert alert-success" role="status"><CircleCheck aria-hidden="true" /><span>{notice}</span></div>}
      {tab === "workspaces" && <Workspaces plans={plans} onError={setError} onNotice={setNotice} />}
      {tab === "people" && <PlatformPeople onError={setError} onNotice={setNotice} />}
      {tab === "sign-ups" && <SignUps onError={setError} />}
      {tab === "lms" && <LtiApprovals onError={setError} onNotice={setNotice} />}
      {tab === "library" && <LibraryConsole onError={setError} onNotice={setNotice} />}
      {tab === "ai" && (
        <>
          <AiCeilings onError={setError} />
          <AiConsole onError={setError} />
        </>
      )}
      {tab === "emails" && (
        <>
          <div className="segmented con-segmented" role="tablist" aria-label="Emails">
            {([["sent", "Sent emails"], ["templates", "Templates"]] as const).map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={emailView === k} className={emailView === k ? "on" : ""}
                      onClick={() => { setEmailView(k); setNotice(null); setError(null); }}>{label}</button>
            ))}
          </div>
          {emailView === "sent"
            ? <EmailConsole onError={setError} onNotice={setNotice} />
            : <EmailTemplates onError={setError} onNotice={setNotice} />}
        </>
      )}
      {tab === "integrations" && <IntegrationsConsole onError={setError} onNotice={setNotice} />}
      {tab === "settings" && (
        <>
          <ThemeSettings onError={setError} onNotice={setNotice} />
          <LocationSettings onError={setError} onNotice={setNotice} />
        </>
      )}
    </div>
  );
}

interface Feedback {
  onError: (message: string | null) => void;
  onNotice: (message: string | null) => void;
}

function message(e: unknown): string {
  return e instanceof ApiError ? e.message : "That did not work. Please try again.";
}

type Pending = { id: string; action: "suspend" | "close" | "restore" } | null;

function Workspaces({ plans, onError, onNotice }: { plans: string[] } & Feedback) {
  const [kind, setKind] = useState<"" | "SCHOOL" | "INDEPENDENT">("");
  const [query, setQuery] = useState("");
  const [list, setList] = useState<Workspace[] | null>(null);
  const [pending, setPending] = useState<Pending>(null);
  const [reason, setReason] = useState("");

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (kind) params.set("kind", kind);
    if (query.trim()) params.set("q", query.trim());
    api<Workspace[]>("/api/v1/platform/workspaces?" + params.toString())
      .then(setList)
      .catch((e: unknown) => onError(message(e)));
  }, [kind, query, onError]);

  useEffect(() => {
    const timer = setTimeout(load, 250);
    return () => clearTimeout(timer);
  }, [load]);

  async function act(path: string, method: string, body: unknown, done: string) {
    onError(null);
    try {
      await api(path, { method, body });
      onNotice(done);
      setPending(null);
      setReason("");
      load();
    } catch (e) {
      onError(message(e));
    }
  }

  return (
    <div className="stack">
      <div className="con-filters">
        <div className="segmented con-segmented" role="tablist" aria-label="Show">
          {([["", "All"], ["SCHOOL", "Schools"], ["INDEPENDENT", "Teachers on their own"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? "on" : ""}
                    onClick={() => setKind(k)}>{label}</button>
          ))}
        </div>
        <input type="search" aria-label="Search by name, code or email" placeholder="Search by name, code or email"
               value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>

      {!list && <LoadingState rows={4} />}
      {list && list.length === 0 && <EmptyState title="Nobody matches">Try another search, or show everyone.</EmptyState>}
      {list && list.length > 0 && (
        <div className="table-scroll con-table" tabIndex={0} role="region" aria-label="Schools and teachers">
          <table>
            <thead>
              <tr>
                <th scope="col">Name</th><th scope="col">Kind</th><th scope="col">Signed up by</th><th scope="col">Place</th>
                <th scope="col">Status</th><th scope="col">Plan</th><th scope="col">Joined</th>
                <th scope="col"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {list.map((w) => {
                const st = schoolStatus(w.status);
                const open = pending?.id === w.id ? pending : null;
                const ask = (action: "suspend" | "close" | "restore") => { setPending({ id: w.id, action }); setReason(""); };
                return (
                  <tr key={w.id}>
                    <th scope="row">
                      {w.name}
                      {w.schoolCode && <span className="con-sub"><a href={"/s/" + w.schoolCode}>/s/{w.schoolCode}</a></span>}
                    </th>
                    <td>{w.kind === "SCHOOL" ? "School" : "Teacher"}</td>
                    <td className="con-wrap">
                      {w.ownerName ?? "—"}
                      {w.ownerEmail && (
                        <span className="con-sub">{w.ownerEmail}{w.ownerVerified ? " · confirmed" : " · not confirmed yet"}</span>
                      )}
                    </td>
                    <td>{[w.city, countryName(w.countryCode)].filter(Boolean).join(", ") || "—"}</td>
                    <td><span className={"chip chip-" + st.tone}>{st.label}</span></td>
                    <td>
                      <select aria-label={"Plan for " + w.name} value={w.planCode} disabled={w.status === "CLOSED"}
                              onChange={(e) => act(`/api/v1/platform/workspaces/${w.id}/plan`, "PUT", { planCode: e.target.value },
                                `${w.name} is now on the ${e.target.value} plan.`)}>
                        {plans.map((p) => <option key={p} value={p}>{p}</option>)}
                      </select>
                    </td>
                    <td className="con-nowrap">{new Date(w.createdAt).toLocaleDateString()}</td>
                    <td>
                      {open ? (
                        <div className="con-reason">
                          <textarea rows={2} value={reason} placeholder="Why? Kept in the audit log (10 characters or more)."
                                    aria-label="Reason" onChange={(e) => setReason(e.target.value)} />
                          <div className="row con-tight">
                            <button className="btn btn-light btn-sm" type="button" onClick={() => setPending(null)}>Cancel</button>
                            <button className={open.action === "restore" ? "btn btn-primary btn-sm" : "btn btn-danger btn-sm"} type="button"
                                    disabled={reason.trim().length < 10}
                                    onClick={() => act(`/api/v1/platform/workspaces/${w.id}/${open.action}`, "POST", { text: reason },
                                      open.action === "suspend" ? `${w.name} is suspended. Everyone there is signed out.`
                                        : open.action === "restore"
                                          ? `${w.name} is restored as Suspended: nobody can sign in until you press Resume.`
                                          : `${w.name} is closed. You can restore it later.`)}>
                              {open.action === "suspend" ? "Suspend now" : open.action === "restore" ? "Restore as suspended" : "Close"}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="con-actions">
                          {w.status === "SUSPENDED" && (
                            <button className="btn btn-light btn-sm" type="button"
                                    onClick={() => act(`/api/v1/platform/workspaces/${w.id}/resume`, "POST", undefined, `${w.name} is live again.`)}>
                              Resume<span className="sr-only"> {w.name}</span>
                            </button>
                          )}
                          {w.status === "ACTIVE" && (
                            <button className="btn btn-light btn-sm" type="button" onClick={() => ask("suspend")}>
                              Suspend…<span className="sr-only"> {w.name}</span>
                            </button>
                          )}
                          {w.status === "CLOSED" && (
                            <button className="btn btn-light btn-sm" type="button" onClick={() => ask("restore")}>
                              Restore…<span className="sr-only"> {w.name}</span>
                            </button>
                          )}
                          {w.status !== "CLOSED" && (
                            <MoreMenu label={"More for " + w.name}>
                              <button type="button" className="danger" onClick={() => ask("close")}>
                                <Ban aria-hidden="true" />Close…
                              </button>
                            </MoreMenu>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Teachers and schools that signed up on each of the last 30 days, newest first. */
function SignUps({ onError }: { onError: (message: string | null) => void }) {
  const [days, setDays] = useState<SignUpDay[] | null>(null);

  useEffect(() => {
    api<SignUpDay[]>("/api/v1/platform/sign-ups?days=30").then(setDays).catch((e: unknown) => onError(message(e)));
  }, [onError]);

  if (!days) return <LoadingState rows={4} />;
  const most = Math.max(1, ...days.map((d) => d.teachers + d.schools));
  const teachers = days.reduce((n, d) => n + d.teachers, 0);
  const schools = days.reduce((n, d) => n + d.schools, 0);
  return (
    <div className="stack">
      <div className="con-stats con-stats-sm" role="group" aria-label="The last 30 days">
        <div className="con-stat"><span className="con-stat-label">Teachers signed up</span><strong className="con-stat-value">{teachers}</strong><span className="con-stat-note">Last 30 days</span></div>
        <div className="con-stat"><span className="con-stat-label">Schools signed up</span><strong className="con-stat-value">{schools}</strong><span className="con-stat-note">Last 30 days</span></div>
      </div>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-label="Sign-ups per day, newest first">
        <table>
          <thead><tr><th scope="col">Day</th><th scope="col" className="num">Teachers</th><th scope="col" className="num">Schools</th><th aria-hidden="true" /></tr></thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr key={d.day}>
                <td>{new Date(d.day + "T00:00:00").toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}</td>
                <td className="num">{d.teachers}</td>
                <td className="num">{d.schools}</td>
                <td className="con-bar-cell" aria-hidden="true">
                  <div className="signup-bar">
                    <span style={{ width: (100 * d.teachers) / most + "%" }} className="signup-bar-teachers" />
                    <span style={{ width: (100 * d.schools) / most + "%" }} className="signup-bar-schools" />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
