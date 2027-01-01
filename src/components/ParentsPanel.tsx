"use client";

import { X } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { api, ApiError } from "@/lib/api";
import { type LinkedParent, PARENT_STATES } from "@/lib/parents";
import { useSay } from "@/lib/say";
import "@/theme/revision.css";
import "@/theme/parents.css";

/** As long as the slide in revision.css, so the panel is there until it is out of sight. */
const SLIDE_MS = 220;

/**
 * Who may see one student's progress from home: the school admin invites a parent, sends the invitation again, or removes the
 * link, which ends the parent's access at once. The same side panel as a revision (theme/revision.css).
 */
export function ParentsPanel({ student, switchedOn, onChanged, onClosed }: {
  student: { userId: string; name: string };
  /** The school's "Parent accounts" switch. While it is off nobody can be invited, but a link can still be removed. */
  switchedOn: boolean;
  onChanged: () => void;
  onClosed: () => void;
}) {
  const say = useSay();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [confirm, confirmDialog] = useConfirm();
  const [parents, setParents] = useState<LinkedParent[] | null>(null);
  const [notLoaded, setNotLoaded] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const address = "/api/v1/admin/people/" + student.userId + "/parents";

  const load = useCallback(() => {
    setNotLoaded(null);
    api<LinkedParent[]>(address).then(setParents)
      .catch((e: unknown) => setNotLoaded(e instanceof ApiError ? e.message : "IS Quiz could not load this student's parents. Check your connection and try again."));
  }, [address]);
  useEffect(load, [load]);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  /** Runs one change, and shows what the API said about it. */
  async function change(work: () => Promise<string>, failed: string): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    setProblem(null);
    setDone(null);
    try {
      setDone(await work());
      onChanged();
      return true;
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : failed);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function invite(e: FormEvent) {
    e.preventDefault();
    const isInvited = await change(async () => {
      const r = await api<{ message: string; parents: LinkedParent[] }>(address, { method: "POST", body: { name: name.trim(), email: email.trim() } });
      setParents(r.parents);
      return r.message;
    }, "IS Quiz could not invite this parent. Please try again.");
    if (isInvited) { setName(""); setEmail(""); }
  }

  const sendAgain = (p: LinkedParent) => change(async () => {
    const r = await api<{ message?: string }>("/api/v1/admin/invitations/" + p.invitationId + "/resend", { method: "POST" });
    load();
    return r.message ?? "Sent again, with a new link.";
  }, "IS Quiz could not send the invitation again. Please try again.");

  async function remove(p: LinkedParent) {
    if (!(await confirm({
      title: say("Remove {parent} from {student}?", { parent: p.name, student: student.name }),
      message: say("They stop seeing this student at once. To let them back in you need to invite them again."),
      confirmLabel: say("Remove"),
      danger: true,
    }))) return;
    await change(async () => {
      setParents(await api<LinkedParent[]>(address + "/" + p.userId, { method: "DELETE" }));
      return say("{name} no longer sees this student.", { name: p.name });
    }, "IS Quiz could not remove this parent. Please try again.");
  }

  return (
    <>
      <dialog ref={dialog} className="rev-panel" aria-labelledby={id + "-title"} onClose={() => setTimeout(onClosed, SLIDE_MS)}>
        <header className="rev-panel-head">
          <div>
            <h2 id={id + "-title"}>{say("Parents of {name}", { name: student.name })}</h2>
            <p className="muted">{say("A parent sees only this student's own games, assignments and standards. Never another student, and no device or place.")}</p>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" aria-label={say("Close")} onClick={() => dialog.current?.close()}><X aria-hidden="true" /></button>
        </header>

        <div className="rev-panel-body">
          {done && <div className="alert alert-success" role="status">{say.known(done)}</div>}
          {problem && <div className="alert alert-danger" role="alert">{say.known(problem)}</div>}
          {notLoaded && (
            <div className="alert alert-danger" role="alert">
              <p>{say.known(notLoaded)}</p>
              <button type="button" className="btn btn-light" onClick={load}>{say("Try again")}</button>
            </div>
          )}
          <section aria-labelledby={id + "-linked"}>
            <h3 id={id + "-linked"}>{say("Linked now")}</h3>
            {!parents && !notLoaded && <p role="status" className="muted">{say("Loading…")}</p>}
            {parents?.length === 0 && <p className="muted">{say("No parent is linked to this student.")}</p>}
            {parents && parents.length > 0 && (
              <ul className="parent-links" role="list">
                {parents.map((p) => (
                  <li key={p.userId}>
                    <div>
                      <strong><bdi>{p.name}</bdi></strong>{" "}
                      <span className={"chip " + PARENT_STATES[p.state].tone}>{say(PARENT_STATES[p.state].words)}</span>
                      <div className="muted"><bdi>{p.email}</bdi></div>
                    </div>
                    <div className="parent-link-actions">
                      {p.invitationId && p.state !== "JOINED" && switchedOn && (
                        <button type="button" className="btn btn-light" disabled={busy} onClick={() => sendAgain(p)}>{say("Send again")}<span className="sr-only"> {p.name}</span></button>
                      )}
                      <button type="button" className="btn btn-light" disabled={busy} onClick={() => remove(p)}>{say("Remove")}<span className="sr-only"> {p.name}</span></button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby={id + "-invite"}>
            <h3 id={id + "-invite"}>{say("Invite a parent")}</h3>
            {switchedOn ? (
              <form className="stack" onSubmit={invite}>
                <p className="muted">{say("They get an email with a link that works once. Check the address with the family: whoever opens the link sees this student.")}</p>
                <FloatingInput id={id + "-name"} label={say("The parent's name")} value={name} required maxLength={120} autoComplete="off"
                               onChange={(e) => setName(e.target.value)} />
                <FloatingInput id={id + "-email"} type="email" label={say("The parent's email")} value={email} required maxLength={254} autoComplete="off"
                               onChange={(e) => setEmail(e.target.value)} />
                <button type="submit" className="btn btn-primary" disabled={busy || !name.trim() || !email.trim()}>{busy ? say("Sending…") : say("Send the invitation")}</button>
              </form>
            ) : (
              <p className="muted">{say("Parent accounts are switched off at your school, so nobody can be invited and linked parents see nothing. The switch is under the list on the People page.")}</p>
            )}
          </section>
        </div>
      </dialog>
      {confirmDialog}
    </>
  );
}
