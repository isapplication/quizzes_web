"use client";

import { Search, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { ErrorState } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { useSay } from "@/lib/say";
import { type Colleague, type GroupMember, MIN_SEARCH_LETTERS, STAFF_GROUPS } from "@/lib/staffGroups";
import { useNewestLoad } from "@/lib/useNewestLoad";

const TYPING_PAUSE_MS = 300;

/** Finds teachers and school admins of the school by name, to add to a group. It shows their name and grades, nothing else. */
export function AddColleague({ members, busy, onAdd }: { members: GroupMember[]; busy: boolean; onAdd: (colleague: Colleague) => Promise<boolean> }) {
  const say = useSay();
  const [name, setName] = useState("");
  const [found, setFound] = useState<Colleague[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const wanted = name.trim();
  const canSearch = wanted.length >= MIN_SEARCH_LETTERS;

  const startSearch = useNewestLoad();
  useEffect(() => {
    // Counts as the newest search at once, so the answer to the letters before never shows for these.
    const isNewest = startSearch();
    setError(null);
    if (!canSearch) { setFound(null); return; }
    const timer = setTimeout(async () => {
      try {
        const colleagues = await api<Colleague[]>(STAFF_GROUPS + "/colleagues?q=" + encodeURIComponent(wanted));
        if (isNewest()) setFound(colleagues);
      } catch (e) {
        if (isNewest()) setError(e instanceof ApiError ? e.message : "IS Quiz could not search your colleagues. Please try again.");
      }
    }, TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [wanted, canSearch, startSearch]);

  async function add(colleague: Colleague) {
    // Its button is gone now; the next colleague is one word away.
    if (await onAdd(colleague)) box.current?.querySelector("input")?.focus();
  }

  const memberIds = new Set(members.map((m) => m.userId));
  return (
    <div ref={box} className="sg-part">
      <FloatingInput type="search" icon={<Search />} label={say("Search by name")} value={name} maxLength={120} autoComplete="off"
                     onChange={(e) => setName(e.target.value)} />
      <p className="muted" role="status">
        {found === null || !canSearch ? say("Type at least 2 letters of your colleague's name.")
          : found.length === 0 ? say("No teacher or school admin has this in their name.")
          : found.length === 1 ? say("1 colleague found") : say("{n} colleagues found", { n: found.length })}
      </p>
      {error && <ErrorState message={error} />}
      {canSearch && found && found.length > 0 && (
        <ul className="sg-list">
          {found.map((c) => (
            <li key={c.userId}>
              <div>
                <bdi>{c.name}</bdi>
                {c.grades.length > 0 && <span className="muted">{c.grades.map((g) => gradeLabel(g, say)).join(", ")}</span>}
              </div>
              {memberIds.has(c.userId)
                ? <span className="muted">{say("In the group")}</span>
                : <button type="button" className="btn btn-light" disabled={busy} onClick={() => add(c)}>
                    <UserPlus aria-hidden="true" />{say("Add")}<span className="sr-only"> {c.name}</span></button>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
