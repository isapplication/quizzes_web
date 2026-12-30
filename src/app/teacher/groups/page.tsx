"use client";

import "@/theme/staff-groups.css";
import { LogOut, Pencil, Plus, ShieldCheck, Trash2, UserMinus, UsersRound } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { FormDialog } from "@/components/QuizArrangement";
import { AddColleague } from "@/components/staff/AddColleague";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { FloatingInput } from "@/components/ui/FloatingField";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { keepFocus } from "@/lib/keepFocus";
import { isSchoolAdmin, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { groupAddress, type GroupMember, type GroupPage, isOnlyManager, MAX_GROUP_NAME, shownGroup, STAFF_GROUPS, type StaffGroup } from "@/lib/staffGroups";
import { useNewestLoad } from "@/lib/useNewestLoad";
import { useReturnToPage } from "@/lib/useReturnToPage";

/** Groups of the school's staff, to share quizzes and folders with. */
export default function StaffGroupsRoute() {
  return (
    <AppFrame>
      <StaffGroups />
    </AppFrame>
  );
}

function StaffGroups() {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const asked = useSearchParams().get("group");
  const [groups, setGroups] = useState<StaffGroup[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);

  const startLoad = useNewestLoad();
  const load = useCallback(async () => {
    const isNewest = startLoad();
    try {
      const loaded = await api<StaffGroup[]>(STAFF_GROUPS);
      if (!isNewest()) return;
      setGroups(loaded);
      setError(null);
    } catch (e) {
      if (isNewest()) setError(e instanceof ApiError ? e.message : "IS Quiz could not load your groups. Please try again.");
    }
  }, [startLoad]);
  useEffect(() => { void load(); }, [load]);
  useReturnToPage(load);

  const open = (groupId: string | null) => router.push(groupAddress(groupId), { scroll: false });
  const newGroup = <button type="button" className="btn btn-primary" onClick={() => setNaming(true)}><Plus aria-hidden="true" />{say("New group")}</button>;
  const shown = groups && shownGroup(groups, asked);

  return (
    <div className="stack">
      <PageHeader title={say("Staff groups")} action={groups && groups.length > 0 ? newGroup : undefined}
                  description={say("Share quizzes with the colleagues who need them, such as the Math teachers, instead of with all staff.")} />
      {error && <ErrorState message={error} onRetry={() => void load()} />}
      {!groups && !error && <LoadingState label={say("Loading your groups")} />}
      {groups?.length === 0 && (
        <EmptyState icon={UsersRound} title={say("No groups yet")} action={newGroup}>
          {say("Make a group, add colleagues to it, and share your quizzes with that group only.")}
        </EmptyState>
      )}
      {groups && groups.length > 0 && (
        <div className="quiz-shelves">
          <div className="shelf-columns">
            <GroupList groups={groups} shown={shown} onOpen={open} />
            {shown
              ? <ChosenGroup key={shown.groupId} groupId={shown.groupId} onChanged={load} onGone={() => { open(null); void load(); }} />
              : (
                <div className="alert alert-warning">
                  {say("This group isn't there, or you aren't in it any more.")}{" "}
                  <Link href={groupAddress(null)}>{say("Show my groups")}</Link>
                </div>
              )}
          </div>
        </div>
      )}
      <p className="muted">{say(isSchoolAdmin(me) ? "As a school admin you see and manage every group." : "School admins can see and manage every group.")}</p>
      {naming && <GroupNameDialog onClose={() => setNaming(false)} onSaved={async (page) => { await load(); open(page.group.groupId); }} />}
    </div>
  );
}

/** A list beside the chosen group, a row above it on a tablet, one picker on a phone. */
function GroupList({ groups, shown, onOpen }: { groups: StaffGroup[]; shown: StaffGroup | null; onOpen: (groupId: string) => void }) {
  const say = useSay();
  const mine = groups.filter((g) => g.member);
  const others = groups.filter((g) => !g.member);
  const links = (some: StaffGroup[]) => some.map((g) => (
    <Link key={g.groupId} href={groupAddress(g.groupId)} scroll={false} prefetch={false} aria-current={g.groupId === shown?.groupId ? "page" : undefined}>
      <UsersRound aria-hidden="true" /><bdi>{g.name}</bdi><span className="muted">{g.members}</span></Link>
  ));
  const options = (some: StaffGroup[]) => some.map((g) => <option key={g.groupId} value={g.groupId}>{g.name + " (" + g.members + ")"}</option>);
  return (
    <div className="shelf-folders">
      <nav aria-label={say("Staff groups")}>
        {links(mine)}
        {others.length > 0 && <p className="sg-others">{say("Other groups of the school")}</p>}
        {links(others)}
      </nav>
      <select aria-label={say("Group")} value={shown?.groupId ?? ""} onChange={(e) => onOpen(e.target.value)}>
        {!shown && <option value="">{say("Choose a group")}</option>}
        {others.length === 0 ? options(mine) : (
          <>
            {mine.length > 0 && <optgroup label={say("My groups")}>{options(mine)}</optgroup>}
            <optgroup label={say("Other groups of the school")}>{options(others)}</optgroup>
          </>
        )}
      </select>
    </div>
  );
}

/** {@code onChanged}: its name or number of members changed. {@code onGone}: the reader deleted or left it. */
function ChosenGroup({ groupId, onChanged, onGone }: { groupId: string; onChanged: () => Promise<void>; onGone: () => void }) {
  const say = useSay();
  const me = useMe();
  const [page, setPage] = useState<GroupPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const heading = useRef<HTMLHeadingElement>(null);
  const address = STAFF_GROUPS + "/" + groupId;

  const startLoad = useNewestLoad();
  const load = useCallback(async () => {
    const isNewest = startLoad();
    try {
      const loaded = await api<GroupPage>(address);
      if (!isNewest()) return;
      setPage(loaded);
      setError(null);
    } catch (e) {
      if (isNewest()) setError(e instanceof ApiError ? e.message : "IS Quiz could not load this group. Please try again.");
    }
  }, [address, startLoad]);
  useEffect(() => { void load(); }, [load]);
  useReturnToPage(load);

  /** Saves one change, then shows the group as it is on the server, also when the change was refused. */
  async function change(save: () => Promise<unknown>, done: string, failure: string): Promise<boolean> {
    setBusy(true);
    let reason: string | null = null;
    try {
      await save();
      toast(done);
    } catch (e) {
      reason = e instanceof ApiError ? e.message : failure;
    }
    await Promise.all([load(), onChanged()]);
    setError(reason);
    setBusy(false);
    keepFocus(heading.current);
    return reason === null;
  }

  const setManager = (m: GroupMember, manager: boolean) => change(
    () => api(address + "/members/" + m.userId, { method: "PUT", body: { manager } }),
    manager ? say("{name} is a manager now.", { name: m.name }) : say("{name} is no longer a manager.", { name: m.name }),
    "IS Quiz could not change this member. Please try again.");

  async function remove(m: GroupMember) {
    const sure = await confirm({
      title: say("Remove {name} from the group?", { name: m.name }), confirmLabel: say("Remove"),
      message: say("They can't open this group's quizzes any more, and what they shared with it stops being shared with it. Copies they made stay theirs."),
    });
    if (sure) await change(() => api(address + "/members/" + m.userId, { method: "DELETE" }),
      say("{name} is no longer in the group.", { name: m.name }), "IS Quiz could not change this member. Please try again.");
  }

  /** Ends with the group gone from this page, or with the reason why not. */
  async function goAway(url: string, done: string, failure: string) {
    setBusy(true);
    try {
      await api(url, { method: "DELETE" });
      toast(done);
      onGone();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : failure);
      setBusy(false);
    }
  }

  async function leave(name: string) {
    const sure = await confirm({
      title: say("Leave {group}?", { group: name }), confirmLabel: say("Leave the group"),
      message: say("You can't open this group's quizzes any more, and what you shared with it stops being shared with it. Copies you made stay yours."),
    });
    if (!sure) return;
    const myMembership = address + "/members/" + me.userId;
    const done = say("You left {group}.", { group: name });
    const failure = "IS Quiz could not take you out of the group. Please try again.";
    // A school admin still sees the group they left, so it stays open, without them in it.
    if (isSchoolAdmin(me)) await change(() => api(myMembership, { method: "DELETE" }), done, failure);
    else await goAway(myMembership, done, failure);
  }

  async function deleteGroup(name: string) {
    const sure = await confirm({
      title: say("Delete the group \"{group}\"?", { group: name }), confirmLabel: say("Delete the group"), danger: true,
      message: say("Nothing is shared with it any more. Every quiz and folder stays with its owner. You can't undo this."),
    });
    if (sure) await goAway(address, say("The group \"{group}\" was deleted.", { group: name }), "IS Quiz could not delete the group. Please try again.");
  }

  if (!page) return error ? <ErrorState message={error} onRetry={load} /> : <LoadingState label={say("Loading the group")} />;
  const { group, members } = page;
  const mustStay = isOnlyManager(members, me.userId ?? "");

  return (
    <section className="stack shelf-list" aria-labelledby="group-heading">
      <div className="row shelf-head">
        <h2 id="group-heading" ref={heading} tabIndex={-1}><bdi>{group.name}</bdi></h2>
        {(group.canManage || group.member) && (
          <MoreMenu label={say("More for the group {group}", { group: group.name })}>
            {group.canManage && <button type="button" onClick={() => setRenaming(true)}><Pencil aria-hidden="true" />{say("Rename")}</button>}
            {group.member && !mustStay && <button type="button" onClick={() => leave(group.name)}><LogOut aria-hidden="true" />{say("Leave the group")}</button>}
            {group.canManage && <button type="button" className="danger" onClick={() => deleteGroup(group.name)}><Trash2 aria-hidden="true" />{say("Delete the group")}</button>}
          </MoreMenu>
        )}
      </div>
      {error && <ErrorState message={error} />}
      {!members.some((m) => m.manager) && (
        <p className="alert alert-warning">{say("This group has no manager who can sign in. A school admin can make another member a manager.")}</p>
      )}

      <section className="card sg-part" aria-labelledby="group-members">
        <h3 id="group-members">{say("Members")} <span className="muted">({members.length})</span></h3>
        <ul className="sg-list">
          {members.map((m) => (
            <li key={m.userId}>
              <div>
                <span><bdi>{m.name}</bdi>{m.userId === me.userId && <> {say("(you)")}</>}</span>
                {m.grades.length > 0 && <span className="muted">{m.grades.map((g) => gradeLabel(g, say)).join(", ")}</span>}
              </div>
              {m.manager && <span className="chip">{say("Manager")}</span>}
              {group.canManage && !isOnlyManager(members, m.userId) && (
                <MoreMenu label={say("More for {title}", { title: m.name })}>
                  <button type="button" disabled={busy} onClick={() => setManager(m, !m.manager)}>
                    <ShieldCheck aria-hidden="true" />{m.manager ? say("Stop being a manager") : say("Make a manager")}</button>
                  {m.userId !== me.userId && (
                    <button type="button" className="danger" disabled={busy} onClick={() => remove(m)}>
                      <UserMinus aria-hidden="true" />{say("Remove from the group")}</button>
                  )}
                </MoreMenu>
              )}
            </li>
          ))}
        </ul>
        {mustStay && members.length > 1 && <p className="muted">{say("You are the only manager. To leave, first make another member a manager, or delete the group.")}</p>}
      </section>

      {group.canManage && (
        <section className="card sg-part" aria-labelledby="group-add">
          <h3 id="group-add">{say("Add colleagues")}</h3>
          <AddColleague members={members} busy={busy} onAdd={(c) => change(
            () => api(address + "/members/" + c.userId, { method: "PUT", body: {} }),
            say("{name} is in the group now.", { name: c.name }), "IS Quiz could not add your colleague. Please try again.")} />
        </section>
      )}
      <section className="card sg-part" aria-labelledby="group-shared">
        <h3 id="group-shared">{say("Shared with this group")} <span className="muted">({page.folders.length + page.quizzes.length})</span></h3>
        {page.folders.length + page.quizzes.length === 0
          ? <p className="muted">{say("Nothing yet. Open one of your quizzes or folders, and choose Share with colleagues in its ⋯ menu.")}</p>
          : (
            <ul className="sg-list">
              {page.folders.map((f) => (
                <li key={f.folderId}><div><Link href={"/teacher/shared/" + f.folderId}><bdi>{f.name}</bdi></Link>
                  <span className="muted">{say("Shared folder · by {name}", { name: f.ownerName })}</span></div></li>
              ))}
              {page.quizzes.map((q) => (
                <li key={q.quizId}><div><Link href={"/teacher/quiz/" + q.quizId}><bdi>{q.title}</bdi></Link>
                  <span className="muted">{say("by {name}", { name: q.ownerName })}</span></div></li>
              ))}
            </ul>
          )}
      </section>
      {renaming && <GroupNameDialog group={group} onClose={() => setRenaming(false)} onSaved={async (saved) => { setPage(saved); await onChanged(); }} />}
      {confirmDialog}
    </section>
  );
}

/** Names a new group, or renames {@code group}. */
function GroupNameDialog({ group, onSaved, onClose }: { group?: StaffGroup; onSaved: (page: GroupPage) => Promise<void>; onClose: () => void }) {
  const say = useSay();
  const [name, setName] = useState(group?.name ?? "");

  async function save() {
    await onSaved(await api<GroupPage>(group ? STAFF_GROUPS + "/" + group.groupId : STAFF_GROUPS, { method: group ? "PUT" : "POST", body: { name } }));
  }

  return (
    <FormDialog title={group ? say("Rename the group") : say("New group")} submitLabel={group ? say("Save") : say("Make the group")}
                failure="IS Quiz could not save the group." onSubmit={save} onClose={onClose}>
      <FloatingInput type="text" label={say("Name of the group")} value={name} maxLength={MAX_GROUP_NAME} required dir="auto" autoComplete="off"
                     onChange={(e) => setName(e.target.value)} />
    </FormDialog>
  );
}
