"use client";

import "@/theme/staff-groups.css";
import { Folder as FolderIcon } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { FormDialog } from "@/components/QuizArrangement";
import { ErrorState, LoadingState } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { useSay } from "@/lib/say";
import {
  type Choice, choiceOf, type FolderSharing, folderSharingAddress, isSameChoice, type Loss, lossOf, opensToMore, type QuizSharing, quizSharingAddress,
  type ShareWith, wantedOf,
} from "@/lib/sharing";

/**
 * Who a quiz or a folder is shared with: only its owner, some staff groups, or all staff. It says everything that opens it
 * now, the folder a quiz is in included, and who loses it before that is saved.
 */
export function SharingWindow({ quizId, folderId, title, asAdmin = false, onSaved, onClose }: ({ quizId: string; folderId?: undefined } | { folderId: string; quizId?: undefined }) & {
  title: string;
  /** It is a colleague's, opened by a school admin. */
  asAdmin?: boolean;
  onSaved: (allStaff: boolean) => void | Promise<void>;
  onClose: () => void;
}) {
  const say = useSay();
  const address = quizId !== undefined ? quizSharingAddress(quizId) : folderSharingAddress(folderId);
  const [sharing, setSharing] = useState<QuizSharing | FolderSharing | null>(null);
  const [choice, setChoice] = useState<Choice>({ shareWith: "nobody", groupIds: [] });
  const [error, setError] = useState<string | null>(null);
  const radios = useId();

  const load = useCallback(async () => {
    setError(null);
    try {
      const loaded = await api<QuizSharing | FolderSharing>(address);
      setSharing(loaded);
      setChoice(choiceOf(loaded));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load who this is shared with. Please try again.");
    }
  }, [address]);
  useEffect(() => { void load(); }, [load]);

  async function save() {
    const wanted = wantedOf(choice);
    await api(address, { method: "PUT", body: wanted });
    toast(say("Sharing is saved."));
    await onSaved(wanted.allStaff);
  }

  const option = (shareWith: ShareWith, label: string) => (
    <label className="check folder-choice">
      <input type="radio" name={radios} checked={choice.shareWith === shareWith} onChange={() => setChoice({ ...choice, shareWith })} />
      <span>{label}</span>
    </label>
  );
  const toggle = (groupId: string) => setChoice({
    ...choice, groupIds: choice.groupIds.includes(groupId) ? choice.groupIds.filter((id) => id !== groupId) : [...choice.groupIds, groupId],
  });

  function lossInWords(lost: Loss): string {
    if (lost.who === "colleagues") return say("Your colleagues can't open it any more.");
    const groups = lost.groups.join(", ");
    return lost.who === "all-but" ? say("Staff outside {groups} can't open it any more.", { groups }) : say("{groups} can't open it any more.", { groups });
  }

  const before = sharing && choiceOf(sharing);
  const folder = sharing && "folder" in sharing ? sharing.folder : null;
  const noGroupTicked = choice.shareWith === "groups" && choice.groupIds.length === 0;
  const loss = before && !noGroupTicked ? lossOf(before, choice, sharing.groups, folder) : null;
  return (
    <FormDialog title={say("Share \"{title}\"", { title })} submitLabel={say("Save")} failure="IS Quiz could not save the sharing. It is as it was before."
                ready={before !== null && !noGroupTicked && !isSameChoice(before, choice)} onSubmit={save} onClose={onClose}>
      {error && <ErrorState message={error} onRetry={load} />}
      {!sharing && !error && <LoadingState label={say("Loading who this is shared with")} />}
      {sharing && (
        <>
          <fieldset className="folder-choices">
            <legend className="sr-only">{say("Who can open it")}</legend>
            {option("nobody", asAdmin ? say("Only the owner") : say("Only me"))}
            {option("groups", say("Staff groups"))}
            {choice.shareWith === "groups" && (
              <div className="sg-choices" role="group" aria-label={say("Staff groups")}>
                {sharing.groups.map((g) => (
                  <label key={g.groupId} className="check folder-choice">
                    <input type="checkbox" checked={choice.groupIds.includes(g.groupId)} onChange={() => toggle(g.groupId)} />
                    <span><bdi>{g.name}</bdi> <span className="muted">({g.members})</span></span>
                  </label>
                ))}
                {sharing.groups.length === 0
                  ? <p className="muted">{asAdmin ? say("The owner isn't in a staff group yet.") : say("You aren't in a staff group yet.")} <Link href="/teacher/groups">{say("Open Staff groups")}</Link></p>
                  : noGroupTicked && <p className="muted">{say("Tick at least one group.")}</p>}
              </div>
            )}
            {option("everyone", say("All staff of the school"))}
          </fieldset>
          {folder && (
            <p className="alert sg-note">
              <FolderIcon aria-hidden="true" />
              <span>
                {folder.allStaff
                  ? say("It is in the folder \"{folder}\", which is shared with all staff. They can open it whatever you choose here.", { folder: folder.name })
                  : say("It is in the folder \"{folder}\", which is shared with {groups}. They can open it whatever you choose here.", { folder: folder.name, groups: folder.groupNames.join(", ") })}
              </span>
            </p>
          )}
          {"opened" in sharing && before && <FolderQuizzes sharing={sharing} opening={opensToMore(before, choice)} />}
          <div role="status">{loss && <p className="alert alert-warning">{lossInWords(loss)} {say("Copies they made stay theirs. Games and homework already set go on.")}</p>}</div>
        </>
      )}
    </FormDialog>
  );
}

/** What sharing a folder opens, and what in it stays closed. {@code opening}: the choice opens it to more people. */
function FolderQuizzes({ sharing, opening }: { sharing: FolderSharing; opening: boolean }) {
  const say = useSay();
  const list = (titles: string[]) => <ul className="sg-titles">{titles.map((title, i) => <li key={i}><bdi>{title}</bdi></li>)}</ul>;
  return (
    <>
      {opening && sharing.opened.length > 0 && (
        <div className="alert alert-warning sg-block"><strong>{say("These quizzes of yours open to them:")}</strong>{list(sharing.opened)}</div>
      )}
      {sharing.notOpened.length > 0 && (
        <div className="sg-block"><p className="muted">{say("These are your colleagues' quizzes. Sharing your folder doesn't share them:")}</p>{list(sharing.notOpened)}</div>
      )}
      <p className="muted">{say("A quiz you put in a shared folder later is shared too. You are asked first.")}</p>
    </>
  );
}
