"use client";

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { FloatingInput, FloatingSelect } from "@/components/ui/FloatingField";
import { CircleAlert, FileArchive, FileSpreadsheet, UserPlus, Users } from "lucide-react";
import { AppFrame } from "@/components/AppFrame";
import { api, ApiError, downloadFile } from "@/lib/api";
import { ERASE_UNDO_DAYS, shortDate, studentDataFileName } from "@/lib/privacy";
import { gradeLabel } from "@/lib/content";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { EmptyState, LoadingState, PageHeader } from "@/components/ui/States";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { toast } from "@/components/ui/Toast";
import { useSay } from "@/lib/say";
import { pageTag } from "@/lib/pageTag";
import { LinkQr } from "@/components/LinkQr";
import { ParentsPanel } from "@/components/ParentsPanel";
import { HousePicker, useSchoolHouses } from "@/components/houses/HousePicker";

type Role = "STUDENT" | "TEACHER" | "SCHOOL_ADMIN" | "PARENT";

interface Person {
  userId: string;
  name: string;
  role: Role;
  email: string | null;
  username: string | null;
  grade: number | null;
  classes: string[];
  status: "ACTIVE" | "DISABLED" | "ARCHIVED";
  source: string;
  lastSignInAt: string | null;
  /** Staff: LINKED (joined with their IS Quiz account), INVITED (not accepted yet) or null. */
  account: "LINKED" | "INVITED" | null;
  /** A student whose erasure was asked for: erased for good after this time, unless it is cancelled. */
  eraseAfter?: string | null;
  /** A student's house; null for one without a house and for staff. */
  houseId?: number | null;
}

interface Invitation {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: Role;
  sentAt: string;
  expiresAt: string;
  expired: boolean;
}

interface JoinRequest {
  id: string;
  name: string;
  email: string;
  message: string | null;
  createdAt: string;
}

interface ImportRow {
  line: number;
  role: string;
  name: string;
  login: string;
  problem: string | null;
  firstPassword: string | null;
  inviteLink: string | null;
}

interface ImportResult {
  saved: boolean;
  added: number;
  problems: number;
  rows: ImportRow[];
}

/** A student's way in, shown once: a first password, or an invite link to choose their own (D27). */
interface Login {
  /** Set when the school can email this student's link (adding one student, or a new link). */
  userId?: string;
  name: string;
  username: string;
  password?: string | null;
  link?: string | null;
}

type Access = "INVITE_LINK" | "FIRST_PASSWORD";

/** Per add or import, how new students get in; starts on the school's default. */
function AccessChoice({ value, onChange, id }: { value: Access; onChange: (v: Access) => void; id: string }) {
  const say = useSay();
  return (
    <FloatingSelect id={id} label={say("New students get")} value={value} onChange={(e) => onChange(e.target.value as Access)}>
      <option value="INVITE_LINK">{say("An invite link to choose their own password")}</option>
      <option value="FIRST_PASSWORD">{say("A first password you give them")}</option>
    </FloatingSelect>
  );
}

const ROLE_WORDS: Record<Role, string> = { STUDENT: "Student", TEACHER: "Teacher", SCHOOL_ADMIN: "School admin", PARENT: "Parent" };
const TEMPLATE = "role,name,email,username,grade,classes\n"
  + "teacher,Ms. Sara Ahmed,sara.ahmed@school.org,,,8B\n"
  + "student,Layla A.,,layla.a,8,8B\n"
  + "student,Omar Q.,,omar.q,8,8B;Math club\n";

/** People: the school admin adds teachers and students by hand or from a CSV file, resets passwords, switches people off. */
export default function PeoplePage() {
  return (
    <AppFrame wide>
      <People />
    </AppFrame>
  );
}

type Tab = "people" | "add" | "import";

const TABS: { id: Tab; label: string; Icon: typeof Users }[] = [
  { id: "people", label: "People", Icon: Users },
  { id: "add", label: "Add a person", Icon: UserPlus },
  { id: "import", label: "Import", Icon: FileSpreadsheet },
];

function People() {
  const say = useSay();
  const me = useMe();
  const tabsId = useId();
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});
  const [confirm, confirmDialog] = useConfirm();
  const [tab, setTab] = useState<Tab>("people");
  const [people, setPeople] = useState<Person[] | null>(null);
  const houses = useSchoolHouses();
  const [filter, setFilter] = useState<"" | Role>("");
  const [query, setQuery] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [access, setAccess] = useState<Access>("INVITE_LINK");
  // Quiet adjustments in live games (wave 1, F4b): the school's switch, on unless an admin turns it off.
  const [adjustmentsOn, setAdjustmentsOn] = useState(true);
  // Parent accounts: the school's switch, off until an admin turns it on.
  const [parentAccountsOn, setParentAccountsOn] = useState(false);
  const [parentsOf, setParentsOf] = useState<Person | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logins, setLogins] = useState<Login[]>([]);
  const [changed, setChanged] = useState(0);

  const load = useCallback(() => {
    const params = new URLSearchParams();
    if (filter) params.set("role", filter);
    if (query.trim()) params.set("q", query.trim());
    if (showArchived) params.set("archived", "true");
    api<Person[]>("/api/v1/admin/people?" + params.toString())
      .then(setPeople)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load your people."));
  }, [filter, query, showArchived, changed]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    api<{ access: Access }>("/api/v1/admin/people/access-default").then((r) => setAccess(r.access)).catch(() => undefined);
    api<{ on: boolean }>("/api/v1/admin/adjustments").then((r) => setAdjustmentsOn(r.on)).catch(() => undefined);
    api<{ on: boolean }>("/api/v1/admin/parent-accounts").then((r) => setParentAccountsOn(r.on)).catch(() => undefined);
  }, []);

  async function saveAdjustmentsOn(next: boolean) {
    setError(null);
    try {
      setAdjustmentsOn((await api<{ on: boolean }>("/api/v1/admin/adjustments", { method: "PUT", body: { on: next } })).on);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That setting could not be saved. Please try again.");
    }
  }

  async function saveParentAccountsOn(next: boolean) {
    setError(null);
    try {
      setParentAccountsOn((await api<{ on: boolean }>("/api/v1/admin/parent-accounts", { method: "PUT", body: { on: next } })).on);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That setting could not be saved. Please try again.");
    }
  }

  async function saveDefault(next: Access) {
    setError(null);
    try {
      setAccess((await api<{ access: Access }>("/api/v1/admin/people/access-default", { method: "PUT", body: { access: next } })).access);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save that setting.");
    }
  }

  if (!isSchoolAdmin(me)) {
    return <div className="alert alert-danger">{say("People is for your school's IS Quiz admins.")}</div>;
  }

  const schoolLink = typeof window === "undefined" ? "" : `${window.location.origin}/s/${me.school.code ?? ""}`;

  /** Selects a tab; arrow keys, Home and End move between tabs (the tabs pattern), and the panel follows. */
  function select(next: Tab, focus = false) {
    setTab(next);
    if (focus) tabRefs.current[next]?.focus();
  }

  function tabKeys(e: KeyboardEvent, i: number) {
    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    select(TABS[(to + TABS.length) % TABS.length].id, true);
  }

  async function change(p: Person, body: Partial<Pick<Person, "status">>): Promise<boolean> {
    setError(null);
    try {
      await api(`/api/v1/admin/people/${p.userId}`, { method: "PATCH", body });
      load();
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not save that change.");
      return false;
    }
  }

  async function archive(p: Person) {
    if (!(await confirm({
      title: `Archive ${p.name}?`,
      message: "They are signed out and can't sign in, and they leave your lists. Nothing of theirs is deleted: you can "
        + "restore them under Show archived.",
      confirmLabel: "Archive",
      danger: true,
    }))) return;
    if (await change(p, { status: "ARCHIVED" })) toast(say("{name} was archived.", { name: p.name }));
  }

  async function exportData(p: Person) {
    setError(null);
    try {
      await downloadFile(`/api/v1/admin/people/${p.userId}/export`, studentDataFileName(p.name));
      toast(say("{name}'s data was downloaded.", { name: p.name }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not prepare this student's data. Try again.");
    }
  }

  // Two steps (wave 1, F8a): what erasing means, then the final yes. The student is archived at once and erased after
  // the undo window.
  async function erase(p: Person) {
    if (!(await confirm({
      title: `Erase ${p.name}?`,
      message: "Their results, answers, adjustments and activity will be removed for good. Class totals stay, without "
        + "them. You may want to download their data first.",
      confirmLabel: "Continue",
      danger: true,
    }))) return;
    if (!(await confirm({
      title: `Erase ${p.name} for good?`,
      message: `They are archived now and erased in ${ERASE_UNDO_DAYS} days. Until then you can cancel it; after that it `
        + "can't be undone.",
      confirmLabel: "Erase",
      danger: true,
    }))) return;
    setError(null);
    try {
      const r = await api<{ eraseAfter: string | null }>(`/api/v1/admin/people/${p.userId}/erasure`, { method: "POST" });
      toast(shortDate(r.eraseAfter, pageTag()) ? say("{name} is archived and will be erased on {date}.", { name: p.name, date: shortDate(r.eraseAfter, pageTag()) })
        : say("{name} is archived and will be erased soon.", { name: p.name }));
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not erase this student. Try again.");
    }
  }

  /** Restores an archived person; for a student waiting to be erased, that also cancels the erasure. */
  async function restore(p: Person) {
    if (await change(p, { status: "ACTIVE" })) {
      toast(p.eraseAfter ? say("{name} is restored. Their erasure is cancelled.", { name: p.name }) : say("{name} is restored.", { name: p.name }));
    }
  }

  async function cancelErase(p: Person) {
    setError(null);
    try {
      await api(`/api/v1/admin/people/${p.userId}/erasure`, { method: "DELETE" });
      toast(say("{name} will not be erased. They stay archived until you restore them.", { name: p.name }));
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Quiz could not cancel the erasure. Try again.");
    }
  }

  async function reset(p: Person, how: Access) {
    if (!(await confirm(how === "INVITE_LINK"
      ? {
        title: `Make a new invite link for ${p.name}?`,
        message: "Any earlier link stops working; their password stays until they use the new link.",
        confirmLabel: "Make a new link",
      }
      : {
        title: `Give ${p.name} a new first password?`,
        message: "Their current password stops working.",
        confirmLabel: "Give a new password",
        danger: true,
      }))) return;
    setError(null);
    try {
      const r = await api<{ firstPassword?: string; inviteLink?: string }>(`/api/v1/admin/people/${p.userId}/access`,
        { method: "POST", body: { access: how } });
      setLogins([{ userId: p.userId, name: p.name, username: p.username ?? "", password: r.firstPassword ?? null, link: r.inviteLink ?? null }]);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not reset the password.");
    }
  }

  const added = (login: Login | null) => { setChanged((n) => n + 1); if (login) setLogins([login]); };
  const imported = (newLogins: Login[]) => { setChanged((n) => n + 1); if (newLogins.length) setLogins(newLogins); };
  const searching = query !== "" || filter !== "";

  return (
    <div className="stack">
      <PageHeader title={say("People")}
                  description={<>{say.parts("Teachers and admins join with their own IS Quiz account from an email invitation. Students sign in at {link} with the username you give them.", { link: <strong className="adm-break">{schoolLink}</strong> })}</>} />

      {error && <div className="alert alert-danger" role="alert"><CircleAlert aria-hidden="true" /><span>{say.known(error)}</span></div>}
      {logins.length > 0 && <LoginCards logins={logins} schoolLink={schoolLink} onClose={() => setLogins([])} />}

      <div className="tabs adm-tabs" role="tablist" aria-label={say("People")}>
        {TABS.map((t, i) => (
          <button key={t.id} id={tabsId + t.id} ref={(el) => { tabRefs.current[t.id] = el; }} type="button" role="tab"
                  aria-selected={tab === t.id} tabIndex={tab === t.id ? 0 : -1} className={tab === t.id ? "active" : undefined}
                  onClick={() => select(t.id)} onKeyDown={(e) => tabKeys(e, i)}>
            <t.Icon aria-hidden="true" />{say.known(t.label)}
          </button>
        ))}
      </div>

      {/* Every panel stays mounted (only hidden), so a half-filled form or a checked file survives a tab change. */}
      <div role="tabpanel" aria-labelledby={tabsId + "people"} hidden={tab !== "people"} className="stack">
        <JoinRequests changed={changed} onDecided={() => setChanged((n) => n + 1)} />

        <section className="card stack" aria-labelledby="people-list">
          <div className="adm-section-head">
            <h2 id="people-list">{say("Everyone at {name}", { name: me.school.name })}</h2>
            <div className="adm-filters">
              <select aria-label={say("Show")} value={filter} onChange={(e) => setFilter(e.target.value as "" | Role)}>
                <option value="">{say("Everyone")}</option>
                <option value="STUDENT">{say("Students")}</option>
                <option value="TEACHER">{say("Teachers")}</option>
                <option value="SCHOOL_ADMIN">{say("School admins")}</option>
                <option value="PARENT">{say("Parents")}</option>
              </select>
              <input type="search" aria-label={say("Search people")} placeholder={say("Search name, email or username")}
                     value={query} onChange={(e) => setQuery(e.target.value)} />
              <label className="check adm-check">
                <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
                <span>{say("Show archived")}</span>
              </label>
            </div>
          </div>
          {!people && <LoadingState label={say("Loading people")} />}
          {people && people.length === 0 && (
            <EmptyState icon={Users} title={searching ? say("Nobody matches") : say("No people yet")}
                        action={searching ? undefined : (
                          <button type="button" className="btn btn-primary" onClick={() => select("add", true)}>{say("Add a person")}</button>
                        )}>
              {searching ? say("Try another search.") : say("Add your teachers and students by hand, or import them from a file.")}
            </EmptyState>
          )}
          {people && people.length > 0 && (
            <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="people-caption">
              <table className="sticky-head adm-table">
                <caption id="people-caption" className="sr-only">{say("Everyone at {name}", { name: me.school.name })}</caption>
                <thead>
                  <tr>
                    <th scope="col">{say("Name")}</th><th scope="col">{say("Role")}</th><th scope="col">{say("Signs in with")}</th><th scope="col">{say("Batches")}</th>
                    {houses.length > 0 && <th scope="col">{say("House")}</th>}
                    <th scope="col">{say("Last signed in")}</th><th scope="col">{say("Status")}</th><th scope="col"><span className="sr-only">{say("Actions")}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {people.map((p) => (
                    <tr key={p.userId} className={p.status !== "ACTIVE" ? "muted-row" : undefined}>
                      <th scope="row">{p.name}{p.grade != null && <span className="muted"> · {gradeLabel(p.grade, say)}</span>}</th>
                      <td>{say.known(ROLE_WORDS[p.role]) ?? p.role}</td>
                      <td className="adm-break">
                        {p.email ?? p.username ?? <span className="muted">{say("School's system")}</span>}
                        {p.account === "INVITED" && <> <span className="chip chip-warn">{say("Invited")}</span></>}
                      </td>
                      <td>{p.classes.join(", ") || <span className="muted">—</span>}</td>
                      {houses.length > 0 && <td>{p.role === "STUDENT" ? <HousePicker userId={p.userId} name={p.name} houseId={p.houseId ?? null} houses={houses} /> : <span className="muted">—</span>}</td>}
                      <td>{p.lastSignInAt ? new Date(p.lastSignInAt).toLocaleDateString(pageTag()) : <span className="muted">{say("Never")}</span>}</td>
                      <td>
                        {p.eraseAfter ? (
                          <span className="chip chip-danger">{shortDate(p.eraseAfter, pageTag()) ? say("Erased on {date}", { date: shortDate(p.eraseAfter, pageTag()) }) : say("Erased soon")}</span>
                        ) : (
                          <span className={"chip" + (p.status === "ACTIVE" ? " chip-ok" : "")}>
                            {p.status === "ACTIVE" ? say("Active") : p.status === "ARCHIVED" ? say("Archived") : say("Switched off")}
                          </span>
                        )}
                      </td>
                      <td><PersonActions p={p} self={p.userId === me.userId} onChange={change} onArchive={archive} onReset={reset}
                                         onExport={exportData} onErase={erase} onCancelErase={cancelErase}
                                         onRestore={restore} onParents={setParentsOf} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <Invitations changed={changed} onChanged={() => setChanged((n) => n + 1)} />

        <section className="card adm-setting" aria-labelledby="access-title">
          <div>
            <h2 id="access-title">{say("How new students get in")}</h2>
            <p className="hint">{say("The choice adding or importing students starts on. An invite link lets each student choose their own password, so nobody else knows it.")}</p>
          </div>
          <select aria-label={say("How new students get in")} value={access} onChange={(e) => saveDefault(e.target.value as Access)}>
            <option value="INVITE_LINK">{say("Invite links (recommended)")}</option>
            <option value="FIRST_PASSWORD">{say("First passwords")}</option>
          </select>
        </section>

        <section className="card adm-setting" aria-labelledby="adjustments-title">
          <div>
            <h2 id="adjustments-title">{say("Live game adjustments")}</h2>
            <p className="hint">{say("Teachers may give a student extra time, fewer choices, read-aloud or a hidden timer in live games (extra time also on timed tests), from the student's report. Only that student's device changes, and no reason is stored.")}</p>
          </div>
          <label className="check">
            <input type="checkbox" checked={adjustmentsOn} onChange={(e) => saveAdjustmentsOn(e.target.checked)} />
            <span>{say("Allow adjustments")}</span>
          </label>
        </section>

        <section className="card adm-setting parent-setting" aria-labelledby="parent-accounts-title">
          <div>
            <h2 id="parent-accounts-title">{say("Parent accounts")}</h2>
            <p className="hint">{say("You link a parent to a student from the student's row. The parent then sees that student's games, assignments, time and standards, and nothing about anyone else. Switching this off ends every parent's access at once and keeps the links.")}</p>
          </div>
          <label className="check">
            <input type="checkbox" checked={parentAccountsOn} onChange={(e) => saveParentAccountsOn(e.target.checked)} />
            <span>{say("Allow parent accounts")}</span>
          </label>
        </section>
      </div>

      <div role="tabpanel" aria-labelledby={tabsId + "add"} hidden={tab !== "add"} className="stack">
        <AddPerson defaultAccess={access} onAdded={added} />
      </div>

      <div role="tabpanel" aria-labelledby={tabsId + "import"} hidden={tab !== "import"} className="people-grid">
        <ImportCsv defaultAccess={access} onSaved={imported} hasHouses={houses.length > 0} />
        <OneRosterImport defaultAccess={access} onApplied={imported} />
      </div>

      {parentsOf && (
        <ParentsPanel key={parentsOf.userId} student={parentsOf} switchedOn={parentAccountsOn} onChanged={() => setChanged((n) => n + 1)}
                      onClosed={() => setParentsOf(null)} />
      )}
      {confirmDialog}
    </div>
  );
}

/**
 * One person's row actions: the likely one as a button (switch back on, or a student's new invite link), the rest in
 * the "⋯" menu. An archived person can only be restored; nobody can switch off or archive themselves.
 */
function PersonActions({ p, self, onChange, onArchive, onReset, onExport, onErase, onCancelErase, onRestore, onParents }: {
  p: Person;
  self: boolean;
  onChange: (p: Person, body: Partial<Pick<Person, "status">>) => void;
  onArchive: (p: Person) => void;
  onReset: (p: Person, how: Access) => void;
  onExport: (p: Person) => void;
  onErase: (p: Person) => void;
  onCancelErase: (p: Person) => void;
  onRestore: (p: Person) => void;
  onParents: (p: Person) => void;
}) {
  const say = useSay();
  const student = p.role === "STUDENT";
  if (p.eraseAfter) {
    return (
      <div className="adm-row-actions">
        {/* Restoring also cancels the erasure; cancelling alone keeps them archived. */}
        <button type="button" className="btn btn-light btn-sm" onClick={() => onRestore(p)}>{say("Restore")}<span className="sr-only"> {p.name}</span>
        </button>
        <button type="button" className="btn btn-light btn-sm" onClick={() => onCancelErase(p)}>{say("Cancel erasure")}<span className="sr-only"> {p.name}</span>
        </button>
      </div>
    );
  }
  if (p.status === "ARCHIVED") {
    return (
      <div className="adm-row-actions">
        <button type="button" className="btn btn-light btn-sm" onClick={() => onRestore(p)}>{say("Restore")}<span className="sr-only"> {p.name}</span>
        </button>
        {student && (
          <MoreMenu label={say("More for {name}", { name: p.name })}>
            <button type="button" onClick={() => onExport(p)}>{say("Download data")}</button>
            <button type="button" className="danger" onClick={() => onErase(p)}>{say("Erase…")}</button>
          </MoreMenu>
        )}
      </div>
    );
  }
  const canReset = p.role === "STUDENT" && !!p.username;
  const primary: "switch-on" | "invite" | null = !self && p.status === "DISABLED" ? "switch-on" : canReset ? "invite" : null;
  const hasMore = canReset || !self || student;
  return (
    <div className="adm-row-actions">
      {primary === "switch-on" && (
        <button type="button" className="btn btn-light btn-sm" onClick={() => onChange(p, { status: "ACTIVE" })}>{say("Switch on")}<span className="sr-only"> {p.name}</span>
        </button>
      )}
      {primary === "invite" && (
        <button type="button" className="btn btn-light btn-sm" onClick={() => onReset(p, "INVITE_LINK")}>{say("New invite link")}<span className="sr-only"> {p.name}</span>
        </button>
      )}
      {hasMore && (
        <MoreMenu label={say("More for {name}", { name: p.name })}>
          {canReset && primary !== "invite" && <button type="button" onClick={() => onReset(p, "INVITE_LINK")}>{say("New invite link")}</button>}
          {canReset && <button type="button" onClick={() => onReset(p, "FIRST_PASSWORD")}>{say("New first password")}</button>}
          {!self && primary !== "switch-on" && (
            <button type="button" onClick={() => onChange(p, { status: p.status === "ACTIVE" ? "DISABLED" : "ACTIVE" })}>
              {p.status === "ACTIVE" ? say("Switch off") : say("Switch on")}
            </button>
          )}
          {student && <button type="button" onClick={() => onParents(p)}>{say("Parents")}</button>}
          {student && <button type="button" onClick={() => onExport(p)}>{say("Download data")}</button>}
          {!self && <button type="button" className="danger" onClick={() => onArchive(p)}>{say("Archive")}</button>}
          {student && <button type="button" className="danger" onClick={() => onErase(p)}>{say("Erase…")}</button>}
        </MoreMenu>
      )}
    </div>
  );
}

/** One person by hand. A student's first password comes back once, to print or read out. */
function AddPerson({ onAdded, defaultAccess }: { onAdded: (login: Login | null) => void; defaultAccess: Access }) {
  const say = useSay();
  const [access, setAccess] = useState<Access>(defaultAccess);
  useEffect(() => setAccess(defaultAccess), [defaultAccess]);
  const me = useMe();
  const [role, setRole] = useState<Role>("STUDENT");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [grade, setGrade] = useState("");
  const [classes, setClasses] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const student = role === "STUDENT";

  async function add() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const r = await api<{ person: Person; firstPassword: string | null; inviteLink: string | null }>("/api/v1/admin/people", {
        method: "POST",
        body: {
          role, name,
          email: student ? null : email,
          username: student ? username : null,
          grade: grade === "" ? null : Number(grade),
          classes: classes.split(",").map((c) => c.trim()).filter(Boolean),
          access: student ? access : null,
        },
      });
      onAdded(r.firstPassword || r.inviteLink
        ? { userId: r.person.userId, name: r.person.name, username: r.person.username ?? "", password: r.firstPassword, link: r.inviteLink } : null);
      setNotice(student ? say("{name} was added.", { name: r.person.name }) : me.mailOn
        ? say("{name} was added and emailed an invitation to join.", { name: r.person.name })
        : say("{name} was added. Emails are switched off on this server, so use \"Copy a new link\" under Invitations and share it with them yourself.", { name: r.person.name }));
      setName(""); setEmail(""); setUsername(""); setClasses("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not add this person.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card stack" aria-labelledby="add-person" onSubmit={(e) => { e.preventDefault(); add(); }}>
      <div>
        <h2 id="add-person">{say("Add a person")}</h2>
        <p className="muted">{say("Teachers and admins get an email invitation; a student gets an invite link or a first password, shown once.")}</p>
      </div>
      <div className="form-grid">
        <FloatingSelect id="ap-role" label={say("Role")} value={role} onChange={(e) => setRole(e.target.value as Role)}>
          <option value="STUDENT">{say("Student")}</option>
          <option value="TEACHER">{say("Teacher")}</option>
          <option value="SCHOOL_ADMIN">{say("School admin")}</option>
        </FloatingSelect>
        <FloatingInput id="ap-name" label={say("Name")} type="text" required maxLength={120} value={name}
                       onChange={(e) => setName(e.target.value)} />
        {student ? (
          <FloatingInput id="ap-user" label={say("Username")} type="text" required autoCapitalize="none" value={username}
                         onChange={(e) => setUsername(e.target.value.toLowerCase())} />
        ) : (
          <FloatingInput id="ap-email" label={say("Work email")} type="email" required value={email}
                         onChange={(e) => setEmail(e.target.value)} />
        )}
        <FloatingSelect id="ap-grade" label={student ? say("Grade") : say("Grade (optional)")} value={grade}
                        onChange={(e) => setGrade(e.target.value)}>
          <option value="">—</option>
          {Array.from({ length: 13 }, (_, g) => <option key={g} value={g}>{g === 0 ? say("Kindergarten") : say("Grade {g}", { g })}</option>)}
        </FloatingSelect>
        <div className="field wide">
          <FloatingInput id="ap-classes" label={say("Batches (optional)")} type="text" value={classes}
                         onChange={(e) => setClasses(e.target.value)} />
          <p className="hint">{say("Type a batch's name, with commas between batches. New batches are created for you.")}</p>
        </div>
      </div>
      {student && <AccessChoice id="add-access" value={access} onChange={setAccess} />}
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {notice && <div className="alert alert-success">{say.known(notice)}</div>}
      <div className="row">
        <button className="btn btn-primary" type="submit" disabled={busy || !name.trim() || (student ? !username.trim() : !email.trim())}>
          {busy ? say("Adding…") : say("Add")}
        </button>
      </div>
    </form>
  );
}

/** A CSV file: first checked (every problem listed, nothing saved), then saved all at once. */
function ImportCsv({ onSaved, defaultAccess, hasHouses }: { onSaved: (logins: Login[]) => void; defaultAccess: Access; hasHouses: boolean }) {
  const say = useSay();
  const [access, setAccess] = useState<Access>(defaultAccess);
  useEffect(() => setAccess(defaultAccess), [defaultAccess]);
  const [csv, setCsv] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(save: boolean) {
    setBusy(true);
    setError(null);
    try {
      const r = await api<ImportResult>(`/api/v1/admin/people/import?save=${save}&access=${access}`, { method: "POST", body: { csv } });
      setResult(r);
      if (r.saved) {
        onSaved(r.rows.filter((x) => x.firstPassword || x.inviteLink)
          .map((x) => ({ name: x.name, username: x.login, password: x.firstPassword, link: x.inviteLink })));
        setCsv("");
        setFileName(null);
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not read this file.");
    } finally {
      setBusy(false);
    }
  }

  async function pick(file: File | undefined) {
    if (!file) return;
    if (file.size > 1_000_000) {
      setError("This file is bigger than 1 MB. Split it into smaller files.");
      return;
    }
    setFileName(file.name);
    setResult(null);
    setCsv(await file.text());
  }

  return (
    <section className="card stack" aria-labelledby="import-csv">
      <h2 id="import-csv">{say("Add many from a CSV file")}</h2>
      <p className="muted">
        {say.parts("Columns: {columns}. Teachers need an email, students a username; separate several classes with semicolons.", { columns: <code>role,name,email,username,grade,classes</code> })}{" "}
        {hasHouses && <>{say.parts("You may add a column {column} with the name of each student's house.", { column: <code>house</code> })}{" "}</>}
        <button type="button" className="link-button" onClick={() => download("people-template.csv", TEMPLATE)}>{say("Download the template")}</button>
      </p>
      <label className={"file-drop" + (fileName ? " chosen" : "")}>
        <FileSpreadsheet aria-hidden="true" />
        <span className="file-drop-text">{fileName ?? say("Choose a CSV file")}</span>
        <span className="file-drop-sub">{fileName ? say("Choose another file to replace it") : say("A .csv file of at most 1 MB")}</span>
        <input type="file" accept=".csv,text/csv" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {result && !result.saved && (
        result.problems > 0 ? (
          <div className="alert alert-warning">{result.problems === 1 ? say("1 row needs fixing. Nothing was saved.") : say("{n} rows need fixing. Nothing was saved.", { n: result.problems })}</div>
        ) : (
          <div className="alert alert-success">{say("All {n} rows look right.", { n: result.rows.length })}</div>
        )
      )}
      {result?.saved && <div className="alert alert-success">{result.added === 1 ? say("1 person was added.") : say("{n} people were added.", { n: result.added })}</div>}
      {result && !result.saved && result.rows.length > 0 && (
        <div className="table-scroll adm-scroll-short" tabIndex={0} role="region" aria-labelledby="import-csv-rows">
          <table className="sticky-head adm-table adm-table-fit">
            <caption id="import-csv-rows" className="sr-only">{say("Rows of the file, as checked")}</caption>
            <thead><tr><th scope="col" className="num">{say("Line")}</th><th scope="col">{say("Name")}</th><th scope="col">{say("Email or username")}</th><th scope="col">{say("Check")}</th></tr></thead>
            <tbody>
              {result.rows.map((r) => (
                <tr key={r.line}>
                  <td className="num">{r.line}</td>
                  <td>{r.name}</td>
                  <td>{r.login}</td>
                  <td>{r.problem ? <span className="text-danger">{say.known(r.problem)}</span> : <span className="chip chip-ok">{say("OK")}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AccessChoice id="import-access" value={access} onChange={setAccess} />
      <div className="row">
        <button className="btn btn-light" type="button" disabled={busy || !csv} onClick={() => send(false)}>{say("Check the file")}</button>
        <button className="btn btn-primary" type="button" disabled={busy || !csv || !result || result.saved || result.problems > 0}
                onClick={() => send(true)}>
          {busy ? say("Working…") : result && !result.saved && result.problems === 0 ? say("Add {n} people", { n: result.rows.length }) : say("Add people")}
        </button>
      </div>
    </section>
  );
}

interface RosterCounts {
  add: number;
  change: number;
  switchOff: number;
  unchanged: number;
}

interface RosterPreview {
  previewId: string;
  people: RosterCounts;
  classes: RosterCounts;
  enrollments: number;
  skippedRoles: number;
  problems: { file: string; line: number; message: string }[];
  problemCount: number;
  needsConfirm: string | null;
}

interface RosterApplied {
  added: number;
  changed: number;
  switchedOff: number;
  classesAdded: number;
  classesChanged: number;
  memberships: number;
  /** New students with a username: an invite link or a first password each, shown once. */
  logins: { userId: string; name: string; username: string; firstPassword: string | null; inviteLink: string | null }[];
  /** New students without a usable username: they need one before a link or password. */
  noUsername: number;
}

const MAX_ZIP_BYTES = 20 * 1024 * 1024;


/**
 * A OneRoster 1.1 export (a zip of CSV files) from the school's information system: first a preview (counts and every
 * problem, nothing changed), then "Apply". The zip goes to the API as it is, not as a form upload. A preview lasts
 * 30 minutes. If applying would switch off many people, the API stops and says why; the admin may apply anyway.
 */
function OneRosterImport({ onApplied, defaultAccess }: { onApplied: (logins: Login[]) => void; defaultAccess: Access }) {
  const say = useSay();
  const [access, setAccess] = useState<Access>(defaultAccess);
  useEffect(() => setAccess(defaultAccess), [defaultAccess]);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<RosterPreview | null>(null);
  const [applied, setApplied] = useState<RosterApplied | null>(null);
  const [busy, setBusy] = useState<"preview" | "apply" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  function pick(f: File | undefined) {
    setPreview(null);
    setApplied(null);
    setError(null);
    setNeedsConfirm(false);
    setFile(null);
    if (!f) return;
    if (!f.name.toLowerCase().endsWith(".zip")) {
      setError("Choose the .zip file your school's information system exported (OneRoster 1.1, CSV).");
      return;
    }
    if (f.size > MAX_ZIP_BYTES) {
      setError("This zip is larger than 20 MB. Export only this school, or ask IS Quiz support to raise the limit.");
      return;
    }
    if (f.size === 0) {
      setError("This zip is empty. Export it again from your school's information system.");
      return;
    }
    setFile(f);
  }

  async function check() {
    if (!file) return;
    setBusy("preview");
    setError(null);
    setNeedsConfirm(false);
    setApplied(null);
    try {
      setPreview(await api<RosterPreview>("/api/v1/admin/people/oneroster", { method: "POST", body: file }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not read this zip.");
    }
    setBusy(null);
  }

  async function apply(confirm: boolean) {
    if (!preview) return;
    setBusy("apply");
    setError(null);
    setNeedsConfirm(false);
    try {
      const r = await api<RosterApplied>(
        `/api/v1/admin/people/oneroster/${encodeURIComponent(preview.previewId)}/apply?confirm=${confirm}&access=${access}`,
        { method: "POST" });
      setApplied(r);
      setPreview(null);
      setFile(null);
      onApplied(r.logins.map((l) => ({ userId: l.userId, name: l.name, username: l.username, password: l.firstPassword, link: l.inviteLink })));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not apply this import.");
      setNeedsConfirm(e instanceof ApiError && e.code === "oneroster_needs_confirm");
      if (e instanceof ApiError && e.code === "preview_expired") setPreview(null);
    }
    setBusy(null);
  }

  const p = preview;
  return (
    <section className="card stack" aria-labelledby="oneroster">
      <h2 id="oneroster">{say("Import from OneRoster")}</h2>
      <p className="muted">{say("Export people, classes and enrollments from your school's information system as a OneRoster 1.1 zip (CSV, up to 20 MB). IS Quiz shows what would change first; nothing changes until you choose Apply.")}</p>
      <label className={"file-drop" + (file ? " chosen" : "")}>
        <FileArchive aria-hidden="true" />
        <span className="file-drop-text">{file ? file.name : say("Choose a OneRoster .zip file")}</span>
        <span id="oneroster-hint" className="file-drop-sub">{say("A .zip file of at most 20 MB.")}</span>
        <input type="file" accept=".zip,application/zip,application/x-zip-compressed" aria-describedby="oneroster-hint"
               onChange={(e) => { pick(e.target.files?.[0]); e.currentTarget.value = ""; }} />
      </label>

      {error && (
        <div className="alert alert-danger" role="alert">
          {say.known(error)}
          {needsConfirm && preview && (
            <div className="row adm-alert-actions">
              <button type="button" className="btn btn-light" disabled={busy !== null} onClick={() => apply(true)}>
                {busy === "apply" ? say("Applying…") : say("Apply anyway")}
              </button>
            </div>
          )}
        </div>
      )}

      {applied && (
        <div className="alert alert-success" role="status">{say("Imported. People: {added} added, {changed} changed, {off} switched off. Classes: {classesAdded} added, {classesChanged} changed. Class places: {places}.", { added: applied.added, changed: applied.changed,
            off: applied.switchedOff, classesAdded: applied.classesAdded, classesChanged: applied.classesChanged, places: applied.memberships })}{applied.noUsername > 0 && (
            <>{" "}{applied.noUsername === 1
              ? say("1 new student has no username IS Quiz can use in the file, so no link or password was made. Add the username to the export and import it again, then choose New invite link.")
              : say("{n} new students have no username IS Quiz can use in the file, so no link or password was made. Add their usernames to the export and import it again, then choose New invite link for each.", { n: applied.noUsername })}</>
          )}
        </div>
      )}

      {p && (
        <div className="stack" aria-live="polite">
          {p.needsConfirm && <div className="alert alert-warning">{say.known(p.needsConfirm)}</div>}
          <div className="table-scroll roster-counts" tabIndex={0} role="region" aria-labelledby="oneroster-counts">
            <table className="adm-table">
              <caption id="oneroster-counts" className="sr-only">{say("What the import would change")}</caption>
              <thead>
                <tr><th scope="col"><span className="sr-only">{say("What")}</span></th><th scope="col" className="num">{say("Add")}</th><th scope="col" className="num">{say("Change")}</th><th scope="col" className="num">{say("Switch off")}</th><th scope="col" className="num">{say("Unchanged")}</th></tr>
              </thead>
              <tbody>
                <tr><th scope="row">{say("People")}</th><td className="num">{p.people.add}</td><td className="num">{p.people.change}</td><td className="num">{p.people.switchOff}</td><td className="num">{p.people.unchanged}</td></tr>
                <tr><th scope="row">{say("Batches")}</th><td className="num">{p.classes.add}</td><td className="num">{p.classes.change}</td><td className="num">{p.classes.switchOff}</td><td className="num">{p.classes.unchanged}</td></tr>
              </tbody>
            </table>
          </div>
          <p>
            {p.enrollments === 1 ? say("1 class place") : say("{n} class places", { n: p.enrollments })}
            {p.skippedRoles > 0 && <>{" · "}{p.skippedRoles === 1 ? say("1 guardian or other role not imported") : say("{n} guardians or other roles not imported", { n: p.skippedRoles })}</>}
          </p>
          {p.problemCount > 0 && (
            <div className="alert alert-warning">
              <strong>{p.problemCount === 1 ? say("1 row was skipped:") : say("{n} rows were skipped:", { n: p.problemCount })}</strong>
              <ul className="roster-problems">
                {p.problems.map((x, i) => <li key={i}>{say("{file} line {line}: {message}", { file: x.file, line: x.line, message: say.known(x.message) })}</li>)}
              </ul>
              {p.problemCount > p.problems.length && <p>{say("and {n} more", { n: p.problemCount - p.problems.length })}</p>}
            </div>
          )}
          <p className="hint">{say("This preview lasts 30 minutes. After that, check the file again.")}</p>
          {p.people.add > 0 && <AccessChoice id="oneroster-access" value={access} onChange={setAccess} />}
        </div>
      )}

      <div className="row">
        <button type="button" className="btn btn-light" disabled={busy !== null || !file} onClick={check}>
          {busy === "preview" ? say("Checking…") : say("Check the file")}
        </button>
        <button type="button" className="btn btn-primary" disabled={busy !== null || !p} onClick={() => apply(false)}>
          {busy === "apply" ? say("Applying…") : say("Apply")}
        </button>
      </div>
    </section>
  );
}

/** Students' first logins, shown once: print them, or download them as a CSV file. */
function LoginCards({ logins, schoolLink, onClose }: { logins: Login[]; schoolLink: string; onClose: () => void }) {
  const say = useSay();
  const csv = "name,username,first password,invite link,sign in at\n"
    + logins.map((l) => [l.name, l.username, l.password ?? "", l.link ?? "", schoolLink].map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n") + "\n";
  const links = logins.some((l) => l.link);
  return (
    <section className="card stack login-cards" aria-labelledby="logins-title">
      <div className="adm-section-head">
        <h2 id="logins-title">{logins.length === 1 ? say("How they get in") : say("How {n} students get in", { n: logins.length })}</h2>
        <button type="button" className="btn btn-light" onClick={onClose}>{say("Done")}</button>
      </div>
      <div className="alert alert-warning">
        {links
          ? say("These links are shown only now. Give each student theirs (print the cards, or share the link): it works once, for 7 days, and lets them choose their own password.")
          : say("These first passwords are shown only now. Give each student theirs; they choose their own at their first sign-in.")}
      </div>
      <div className="login-card-grid">
        {logins.slice(0, 60).map((l) => (
          <div className="login-card" key={l.username}>
            <strong>{l.name}</strong>
            <span>{say("Username:")}{" "}<code>{l.username}</code></span>
            {l.password && <span>{say("First password:")}{" "}<code>{l.password}</code></span>}
            {l.link && <LinkQr url={l.link} label={say("QR code: {name}'s invite link", { name: l.name })} size={112} />}
            {l.link && <span className="hint adm-break">{l.link}</span>}
            <span className="muted">{schoolLink}</span>
            {l.link && l.userId && <EmailLink userId={l.userId} link={l.link} name={l.name} />}
          </div>
        ))}
      </div>
      {logins.length > 60 && <p className="muted">{say("Showing 60 of {n}. Download the file for all of them.", { n: logins.length })}</p>}
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={() => download(links ? "student-links.csv" : "first-logins.csv", csv)}>{say("Download as CSV")}</button>
        <button type="button" className="btn btn-light" onClick={() => window.print()}>{say("Print")}</button>
      </div>
    </section>
  );
}

/**
 * Emails one student's link to the adult who passes it on (a parent, or the school office). The server sends it only
 * while it is still this student's current, unused link.
 */
function EmailLink({ userId, link, name }: { userId: string; link: string; name: string }) {
  const say = useSay();
  const id = useId();
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const r = await api<{ message: string }>(`/api/v1/admin/people/${userId}/invite-link/email`, {
        method: "POST", body: { link, to },
      });
      setDone(r.message);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "IS Quiz could not email the link. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="email-link adm-email-link" onSubmit={send}>
      <label htmlFor={id + "-to"}>{say("Email {name}'s link to", { name })}</label>
      <span id={id + "-hint"} className="hint">{say("A parent or the school office, who passes it on.")}</span>
      <div className="adm-inline-form">
        <input id={id + "-to"} type="email" required autoComplete="off" value={to} maxLength={254}
          onChange={(e) => setTo(e.target.value)} aria-describedby={id + "-hint"} />
        <button type="submit" className="btn btn-light" disabled={busy || to.trim() === ""}>{busy ? say("Sending…") : say("Email it")}</button>
      </div>
      {done && <span className="hint" role="status">{say.known(done)}</span>}
      {error && <span className="alert alert-danger" role="alert">{say.known(error)}</span>}
    </form>
  );
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Staff who haven't accepted their invitation yet: send it again (a new link) or withdraw it. Only where emails are switched
 * off can the admin copy a new link: the link proves the email, so it otherwise goes to the person's own inbox alone.
 * Addresses are masked: only the IS Quiz team sees another person's full address.
 */
function Invitations({ changed, onChanged }: { changed: number; onChanged: () => void }) {
  const say = useSay();
  const me = useMe();
  const [list, setList] = useState<Invitation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [shared, setShared] = useState<{ name: string; link: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  useEffect(() => {
    api<Invitation[]>("/api/v1/admin/invitations").then(setList)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the invitations."));
  }, [changed]);

  async function act(i: Invitation, action: "resend" | "revoke") {
    if (action === "revoke" && !(await confirm({
      title: `Withdraw ${i.name}'s invitation?`,
      message: "The link in their email stops working.",
      confirmLabel: "Withdraw",
      danger: true,
    }))) return;
    setError(null);
    setNotice(null);
    setShared(null);
    try {
      const r = await api<{ message?: string } | undefined>(`/api/v1/admin/invitations/${i.id}/${action}`, { method: "POST" });
      setNotice(action === "resend" ? `${i.name}: ${say.known(r?.message ?? "Sent again, with a new link.")}` : say("{name}'s invitation was withdrawn.", { name: i.name }));
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not do that. Please try again.");
    }
  }

  async function newLink(i: Invitation) {
    if (!(await confirm({
      title: `Make a new link for ${i.name}?`,
      message: "Any link sent before stops working.",
      confirmLabel: "Make a new link",
    }))) return;
    setError(null);
    setNotice(null);
    setCopied(false);
    try {
      const r = await api<{ link: string; message: string }>(`/api/v1/admin/invitations/${i.id}/link`, { method: "POST" });
      setShared({ name: i.name, link: r.link });
      setNotice(r.message);
      onChanged();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not do that. Please try again.");
    }
  }

  if (!list || (list.length === 0 && !notice && !error)) return confirmDialog;
  return (
    <section className="card stack" aria-labelledby="invitations">
      <h2 id="invitations">{say("Invitations not accepted yet")}</h2>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {notice && <div className="alert alert-success" role="status">{say.known(notice)}</div>}
      {shared && (
        <div className="field">
          <label htmlFor="invite-link">{say("Invitation link for {name}", { name: shared.name })}</label>
          <div className="adm-inline-form">
            <input id="invite-link" type="text" readOnly value={shared.link} onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className="btn btn-primary" onClick={async () => {
              try { await navigator.clipboard.writeText(shared.link); setCopied(true); } catch { setCopied(false); }
            }}>{copied ? say("Copied") : say("Copy")}</button>
          </div>
          <p className="hint" aria-live="polite">
            {copied ? say("Copied. Send it to them by chat or email.") : say("Send it only to them: whoever opens it can join as them.")}
          </p>
        </div>
      )}
      {list.length > 0 && (
        <div className="table-scroll" tabIndex={0} role="region" aria-labelledby="invitations-caption">
          <table className="adm-table">
            <caption id="invitations-caption" className="sr-only">{say("Invitations not accepted yet")}</caption>
            <thead>
              <tr><th scope="col">{say("Name")}</th><th scope="col">{say("Email")}</th><th scope="col">{say("Role")}</th><th scope="col">{say("Sent")}</th><th scope="col"><span className="sr-only">{say("Actions")}</span></th></tr>
            </thead>
            <tbody>
              {list.map((i) => (
                <tr key={i.id}>
                  <th scope="row">{i.name}</th>
                  <td>{i.email}</td>
                  <td>{say.known(ROLE_WORDS[i.role]) ?? i.role}</td>
                  <td>
                    {new Date(i.sentAt).toLocaleDateString(pageTag())}
                    {i.expired && <> <span className="chip chip-warn">{say("Expired")}</span></>}
                  </td>
                  <td>
                    <div className="adm-row-actions">
                      <button type="button" className="btn btn-light btn-sm" onClick={() => act(i, "resend")}>{say("Send again")}<span className="sr-only"> {i.name}</span>
                      </button>
                      <MoreMenu label={say("More for {name}'s invitation", { name: i.name })}>
                        {!me.mailOn && <button type="button" onClick={() => newLink(i)}>{say("Copy a new link")}</button>}
                        <button type="button" className="danger" onClick={() => act(i, "revoke")}>{say("Withdraw")}</button>
                      </MoreMenu>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {confirmDialog}
    </section>
  );
}

/** Teachers on the school's email domain who asked to join: accept (as a teacher or admin) or decline. */
function JoinRequests({ changed, onDecided }: { changed: number; onDecided: () => void }) {
  const say = useSay();
  const me = useMe();
  const [list, setList] = useState<JoinRequest[] | null>(null);
  const [roles, setRoles] = useState<Record<string, Role>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api<JoinRequest[]>("/api/v1/admin/join-requests").then(setList)
      .catch((e: unknown) => setError(e instanceof ApiError ? e.message : "IS Quiz could not load the requests."));
  }, [changed]);

  async function decide(r: JoinRequest, approve: boolean) {
    setError(null);
    setNotice(null);
    try {
      await api(`/api/v1/admin/join-requests/${r.id}/${approve ? "approve" : "decline"}`, {
        method: "POST", body: approve ? { role: roles[r.id] ?? "TEACHER" } : undefined,
      });
      setNotice(approve
        ? (me.mailOn ? say("{name} joined your school and was emailed.", { name: r.name }) : say("{name} joined your school. They'll see it in Communication when they sign in.", { name: r.name }))
        : say("{name}'s request was declined.", { name: r.name }));
      onDecided();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not do that. Please try again.");
    }
  }

  if (!list || (list.length === 0 && !notice && !error)) return null;
  return (
    <section className="card stack" aria-labelledby="join-requests">
      <h2 id="join-requests">{say("Asking to join")}</h2>
      <p className="muted">{say("Teachers with a confirmed email on your school's domain.")}</p>
      {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
      {notice && <div className="alert alert-success">{say.known(notice)}</div>}
      {list.length > 0 && (
        <ul className="workspace-list">
          {list.map((r) => (
            <li key={r.id}>
              <div>
                <strong>{r.name}</strong> <span className="muted">· {r.email} · {new Date(r.createdAt).toLocaleDateString(pageTag())}</span>
                {r.message && <p className="adm-quote">&ldquo;{say.known(r.message)}&rdquo;</p>}
              </div>
              <div className="adm-row-actions">
                <select aria-label={say("Role for {name}", { name: r.name })} value={roles[r.id] ?? "TEACHER"}
                        onChange={(e) => setRoles({ ...roles, [r.id]: e.target.value as Role })}>
                  <option value="TEACHER">{say("Teacher")}</option>
                  <option value="SCHOOL_ADMIN">{say("School admin")}</option>
                </select>
                <button type="button" className="btn btn-primary" onClick={() => decide(r, true)}>{say("Accept")}<span className="sr-only"> {r.name}</span>
                </button>
                <button type="button" className="btn btn-light" onClick={() => decide(r, false)}>{say("Decline")}<span className="sr-only"> {r.name}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
