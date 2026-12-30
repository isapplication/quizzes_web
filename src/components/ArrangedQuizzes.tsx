"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BookOpenText, Copy, Folder as FolderIcon, FolderInput, FolderPlus, Pencil, Star, Trash2, UsersRound } from "lucide-react";
import { LibraryQuizCard } from "@/components/LibraryCards";
import { ArrangeMenuItems, FolderNameDialog, SharedMark, useQuizArrangement } from "@/components/QuizArrangement";
import { ColleagueQuizCard, OwnQuizCard } from "@/components/QuizCards";
import { QuizTrash } from "@/components/QuizTrash";
import { SharedFolders } from "@/components/staff/SharedFolders";
import { SharingWindow } from "@/components/staff/SharingWindow";
import { StandardFilter } from "@/components/StandardFilter";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { gradeLabel, type QuizSummary } from "@/lib/content";
import {
  chosenFrom, countByFolder, FAVOURITE_MARK, type Folder, isOnShelf, isShared, matches, outsideFolders, type SharedFolder, type Shelf, shelfAddress, shelfOf, type ShelfQuiz,  shelfQuizzes, sharedPlace,
  type Show, SHOW_LABEL, showsFor,
} from "@/lib/quizFolders";
import { keepFocus } from "@/lib/keepFocus";
import { useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
import { useNewestLoad } from "@/lib/useNewestLoad";
import { useReturnToPage } from "@/lib/useReturnToPage";

const QUIZZES = "/api/v1/content/quizzes/";
/** Cards drawn at first and with each "Show more": a teacher with 1,000 quizzes still gets a quick page. */
const CARDS_AT_ONCE = 60;

/**
 * "My quizzes" with folders, favourites and a trash. The arrangement is the teacher's own and kept on the server, so
 * every device shows the same; the list loads again when they come back to the page. {@code whenNone}: shown to a
 * teacher who has no quiz yet.
 */
export function ArrangedQuizzes({ whenNone }: { whenNone: ReactNode }) {
  const say = useSay();
  const me = useMe();
  const router = useRouter();
  const arranged = useQuizArrangement();
  const { show, folderId } = shelfOf(useSearchParams());
  const [mine, setMine] = useState<QuizSummary[] | null>(null);
  const [shared, setShared] = useState<QuizSummary[]>([]);
  const [sharedFolders, setSharedFolders] = useState<SharedFolder[]>([]);
  /** What the sharing window is open for. */
  const [sharing, setSharing] = useState<{ quizId: string; title: string } | { folderId: string; title: string } | null>(null);
  /** Why the lists could not load; the next load that works clears it. */
  const [loadError, setLoadError] = useState<string | null>(null);
  /** Why the teacher's last change failed; it stays while the lists load again. */
  const [refused, setRefused] = useState<string | null>(null);
  const [words, setWords] = useState("");
  const [grade, setGrade] = useState("");
  const [standard, setStandard] = useState("");
  const [withStandard, setWithStandard] = useState<Set<string> | null>(null);
  const [standardError, setStandardError] = useState<string | null>(null);
  const [drawn, setDrawn] = useState(CARDS_AT_ONCE);
  /** The ids picked in "Select"; null when not selecting. */
  const [picked, setPicked] = useState<Set<string> | null>(null);
  /** The folder dialog: naming a new one, or renaming the folder it was opened for, even if that one goes meanwhile. */
  const [naming, setNaming] = useState<"new" | Folder | null>(null);
  const [undone, setUndone] = useState(0);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();
  const heading = useRef<HTMLHeadingElement>(null);
  /** False until the first list is there: opening the page must not move the focus. */
  const wasOnShelf = useRef(false);

  const reloadArrangement = arranged?.reload;
  const startLoad = useNewestLoad();
  const loadQuizzes = useCallback(async () => {
    const isNewest = startLoad();
    try {
      const [own, fromColleagues, theirFolders] = await Promise.all([
        api<QuizSummary[]>(QUIZZES + "mine"), api<QuizSummary[]>(QUIZZES + "shared"),
        me.staffGroups ? api<SharedFolder[]>("/api/v1/content/shared-folders") : [],
      ]);
      if (!isNewest()) return;
      setMine(own);
      setShared(fromColleagues);
      setSharedFolders(theirFolders);
      setLoadError(null);
    } catch (e) {
      if (isNewest()) setLoadError(e instanceof ApiError ? e.message : "IS Quiz could not load your quizzes.");
    }
  }, [startLoad, me.staffGroups]);

  const startStandardLoad = useNewestLoad();
  /** Read when a load starts: "Undo" can come seconds after the delete, when the box already holds another standard. */
  const standardNow = useRef(standard);
  const loadWithStandard = useCallback(async () => {
    const isNewest = startStandardLoad();
    const code = standardNow.current;
    let ids: Set<string> | null = null;
    let failure: string | null = null;
    try {
      if (code) ids = new Set((await api<QuizSummary[]>(QUIZZES + "mine?standard=" + encodeURIComponent(code))).map((q) => q.quizId));
    } catch {
      failure = "IS Quiz could not check which quizzes have this standard, so all of them are shown.";
    }
    if (!isNewest()) return;
    setWithStandard(ids);
    setStandardError(failure);
  }, [startStandardLoad]);
  useEffect(() => {
    standardNow.current = standard;
    void loadWithStandard();
  }, [loadWithStandard, standard]);

  const reload = useCallback(() => Promise.all([loadQuizzes(), loadWithStandard(), reloadArrangement?.()]),
    [loadQuizzes, loadWithStandard, reloadArrangement]);
  const refusals = arranged?.refusals;
  useEffect(() => { void loadQuizzes(); }, [loadQuizzes, refusals]);
  useReturnToPage(reload);

  // Another list starts from its top, with nothing picked. A deleted folder's menu, which had the focus, is gone by now.
  useEffect(() => {
    setDrawn(CARDS_AT_ONCE);
    setPicked(null);
    setRefused(null);
    if (wasOnShelf.current) keepFocus(heading.current);
    wasOnShelf.current = true;
  }, [show, folderId]);

  const arrangement = arranged?.arrangement ?? null;
  const quizzes = useMemo(() => (mine && arrangement ? shelfQuizzes(mine, shared, arrangement) : []), [mine, shared, arrangement]);
  const folderCounts = useMemo(() => countByFolder(quizzes), [quizzes]);
  const onShelf = useMemo(() => quizzes.filter((q) => isOnShelf(q, { show, folderId })), [quizzes, show, folderId]);
  /** Colleagues' folders show first in "Shared with me", and their quizzes inside them. */
  const foldersHere = useMemo(() => (show === "shared" && !folderId ? sharedFolders : []), [show, folderId, sharedFolders]);
  const grades = useMemo(() => [...new Set(onShelf.map((q) => q.grade))].sort((a, b) => a - b), [onShelf]);
  // A filter counts only where its box can show it: a grade this list has, a standard where the box is.
  const gradeHere = grades.includes(Number(grade)) ? grade : "";
  const standardsHere = show === "shared" ? null : withStandard;
  const searching = words.trim() !== "" || gradeHere !== "";
  const shown = useMemo(() => outsideFolders(onShelf, foldersHere, searching).filter((q) => matches(q, { words, grade: gradeHere, withStandard: standardsHere })),
    [onShelf, foldersHere, searching, words, gradeHere, standardsHere]);

  // A quiz that leaves the list takes its focused button with it: the keyboard goes on from the list's heading.
  const shownBefore = useRef(shown);
  useEffect(() => {
    const stillShown = new Set(shown.map((q) => q.id));
    const oneLeft = shownBefore.current.some((q) => !stillShown.has(q.id));
    shownBefore.current = shown;
    if (oneLeft) keepFocus(heading.current);
  }, [shown]);

  // So does the bar for several quizzes. The move dialog closes just after it, and only then gives the focus back.
  const picking = picked !== null;
  const wasPicking = useRef(picking);
  useEffect(() => {
    const barLeft = wasPicking.current && !picking;
    wasPicking.current = picking;
    if (!barLeft) return;
    const timer = setTimeout(() => keepFocus(heading.current), 50);
    return () => clearTimeout(timer);
  }, [picking]);

  const problem = refused ?? loadError ?? standardError ?? arranged?.error ?? null;
  if (!mine || !arrangement) {
    return problem ? <ErrorState message={problem} onRetry={reload} /> : <LoadingState label={say("Loading your quizzes")} />;
  }

  const folder = arrangement.folders.find((f) => f.folderId === folderId) ?? null;
  const pickedQuizzes = picked ? shown.filter((q) => picked.has(q.id)) : [];
  const open = (shelf: Shelf) => router.push(shelfAddress(shelf), { scroll: false });

  /** Moves the focus first: moving it afterwards would cut the message short in a screen reader. */
  function announceFromHeading(tell: () => void) {
    keepFocus(heading.current);
    setTimeout(tell, 100);
  }

  async function duplicate(quizId: string) {
    setBusy(quizId);
    try {
      const copy = await api<{ quizId: string }>(QUIZZES + quizId + "/duplicate", { method: "POST" });
      router.push("/teacher/quiz/" + copy.quizId + "/edit");
    } catch (e) {
      setRefused(e instanceof ApiError ? e.message : "IS Quiz could not copy the quiz.");
      setBusy(null);
    }
  }

  async function restore(quizId: string) {
    let reason: string | null = null;
    try {
      await api(QUIZZES + quizId + "/restore", { method: "POST" });
    } catch (e) {
      reason = e instanceof ApiError ? e.message : "IS Quiz could not restore the quiz.";
    }
    setRefused(reason);
    setUndone((n) => n + 1);
    await reload();
    keepFocus(heading.current);
  }

  async function moveToTrash(q: ShelfQuiz) {
    setBusy(q.id);
    let reason: string | null = null;
    try {
      await api(QUIZZES + q.id, { method: "DELETE" });
    } catch (e) {
      reason = e instanceof ApiError ? e.message : "IS Quiz could not delete the quiz.";
    }
    setRefused(reason);
    await reload();
    setBusy(null);
    if (!reason) announceFromHeading(() => toast(say("\"{title}\" was deleted. It stays in the trash for 30 days.", { title: q.title }),
      { label: say("Undo"), onClick: () => restore(q.id) }));
  }

  async function deleteFolder(gone: Folder) {
    const sure = await confirm({
      title: say("Delete the folder \"{folder}\"?", { folder: gone.name }), message: isShared(gone)
        ? say("Its quizzes stay yours, outside any folder. Colleagues can't open the ones that only this folder shared any more.")
        : say("Its quizzes stay, outside any folder."),
      confirmLabel: say("Delete the folder"),
    });
    if (!sure) return;
    try {
      await api("/api/v1/content/folders/" + gone.folderId, { method: "DELETE" });
      open({ show: "all", folderId: null });
      await reloadArrangement?.();
      announceFromHeading(() => toast(say("The folder \"{folder}\" was deleted.", { folder: gone.name })));
    } catch (e) {
      setRefused(e instanceof ApiError ? e.message : "IS Quiz could not delete the folder.");
    }
  }

  async function addPickedToFavourites() {
    const reason = await arranged!.setFavourite(chosenFrom(pickedQuizzes), true);
    setRefused(reason);
    if (!reason) setPicked(null);
  }

  function pick(id: string) {
    setPicked((ids) => {
      const next = new Set(ids);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  function card(q: ShelfQuiz) {
    const labels = q.favourite ? [FAVOURITE_MARK] : [];
    const arrange = <ArrangeMenuItems chosen={chosenFrom([q])} favourite={q.favourite} folderId={q.folderId} onProblem={setRefused} />;
    if (q.from === "library") return <LibraryQuizCard quiz={q.quiz} showGrade />;
    const copy = (label: "Duplicate" | "Use a copy", className?: string) => (
      <button type="button" className={className} disabled={busy === q.id} onClick={() => duplicate(q.id)}><Copy aria-hidden="true" />{say(label)}</button>
    );
    if (q.from === "colleague") {
      return <ColleagueQuizCard quiz={q.quiz} labels={["Shared", ...labels]} actions={
        <>{copy("Use a copy", "btn btn-light btn-sm")}<MoreMenu label={say("More for {title}", { title: q.title })}>{arrange}</MoreMenu></>} />;
    }
    return <OwnQuizCard quiz={q.quiz} editable={q.quiz.source !== "BANK"} labels={labels} menu={
      <>
        {copy("Duplicate")}
        {arrange}
        {me.staffGroups && q.quiz.versionId && q.quiz.source !== "BANK" && (
          <button type="button" onClick={() => setSharing({ quizId: q.id, title: q.title })}><UsersRound aria-hidden="true" />{say("Share with colleagues…")}</button>
        )}
        {q.quiz.source !== "BANK" && (
          <>
            <hr />
            <button type="button" className="danger" disabled={busy === q.id} onClick={() => moveToTrash(q)}><Trash2 aria-hidden="true" />{say("Delete")}</button>
          </>
        )}
      </>} />;
  }

  return (
    <div className="quiz-shelves stack">
      {problem && <ErrorState message={problem} />}
      <nav className="shelf-filters" aria-label={say("Show")}>
        {showsFor(me).map((s) => (
          <Link key={s} href={shelfAddress({ show: s, folderId })} scroll={false} prefetch={false} aria-current={s === show ? "page" : undefined}>
            {say.known(SHOW_LABEL[s])}</Link>
        ))}
      </nav>
      {show === "trash" ? (
        <QuizTrash heading={heading} restoredOutside={undone} onRestored={reload} />
      ) : (
        <div className="shelf-columns">
          <Folders folders={arrangement.folders} counts={folderCounts} show={show} folderId={folder?.folderId ?? null}
                   onOpen={(id) => open({ show, folderId: id })} onNew={() => setNaming("new")} />
          <section className="stack shelf-list" aria-labelledby="shelf-heading">
            <div className="row shelf-head">
              <h2 id="shelf-heading" ref={heading} tabIndex={-1}>
                <bdi>{folder ? folder.name : show === "all" ? say("All my quizzes") : say.known(SHOW_LABEL[show])}</bdi>
                {folder && show !== "all" && <> · {say.known(SHOW_LABEL[show])}</>}{" "}
                <span className="muted">({shown.length + (searching ? 0 : foldersHere.length)})</span>
              </h2>
              {folder && (
                <MoreMenu label={say("More for the folder {folder}", { folder: folder.name })}>
                  {me.staffGroups && (
                    <button type="button" onClick={() => setSharing({ folderId: folder.folderId, title: folder.name })}>
                      <UsersRound aria-hidden="true" />{say("Share with colleagues…")}</button>
                  )}
                  <button type="button" onClick={() => setNaming(folder)}><Pencil aria-hidden="true" />{say("Rename")}</button>
                  <button type="button" className="danger" onClick={() => deleteFolder(folder)}><Trash2 aria-hidden="true" />{say("Delete the folder")}</button>
                </MoreMenu>
              )}
              {onShelf.length > 0 && (
                <button type="button" className="btn btn-light" aria-pressed={picked !== null}
                        onClick={() => setPicked(picked ? null : new Set())}>{say("Select several")}</button>
              )}
            </div>
            {folder && isShared(folder) && (
              <p className="muted">{folder.allStaff ? say("Shared with all staff of the school") : say("Shared with {groups}", { groups: folder.groupNames!.join(", ") })}</p>
            )}
            {folderId && !folder && (
              <div className="alert alert-warning">
                {say("This folder was deleted, maybe on another device.")}{" "}
                <Link href={shelfAddress({ show, folderId: null })}>{say("Show all my quizzes")}</Link>
              </div>
            )}
            {onShelf.length > 0 && (
              <div className="row shelf-search">
                <input type="search" aria-label={say("Search your quizzes")} placeholder={say("Search your quizzes")} value={words}
                       onChange={(e) => setWords(e.target.value)} />
                <select aria-label={say("Grade")} value={gradeHere} onChange={(e) => setGrade(e.target.value)}>
                  <option value="">{say("All grades")}</option>
                  {grades.map((g) => <option key={g} value={g}>{say.known(gradeLabel(g, say))}</option>)}
                </select>
                {show !== "shared" && <StandardFilter id="my-standard" value={standard} onCommit={setStandard} />}
              </div>
            )}
            {standardsHere && onShelf.some((q) => q.from !== "mine") && <p className="muted">{say("Only your own quizzes can be found by standard.")}</p>}
            {picked && (
              <div className="shelf-picked card" role="group" aria-label={say("Selected quizzes")}>
                <span role="status">{say("{n} selected", { n: pickedQuizzes.length })}</span>
                <button type="button" className="btn btn-light" onClick={() => setPicked(new Set(shown.map((q) => q.id)))}>{say("Select all")}</button>
                <button type="button" className="btn btn-primary" disabled={pickedQuizzes.length === 0}
                        onClick={() => arranged?.askWhereToMove(chosenFrom(pickedQuizzes), sharedPlace(pickedQuizzes), () => setPicked(null))}>
                  <FolderInput aria-hidden="true" />{say("Move to folder…")}</button>
                <button type="button" className="btn btn-light" disabled={pickedQuizzes.length === 0}
                        onClick={addPickedToFavourites}>
                  <Star aria-hidden="true" />{say("Add to favourites")}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setPicked(null)}>{say("Cancel")}</button>
              </div>
            )}
            {!searching && <SharedFolders folders={foldersHere} />}
            {onShelf.length === 0
              ? !(folderId && !folder) && foldersHere.length === 0 && <NothingHere show={show} inFolder={folder !== null} whenNone={whenNone} />
              : shown.length === 0 && (searching || foldersHere.length === 0) && <p className="muted">{say("No quiz matches. Try another word or grade.")}</p>}
            <div className="library-grid">
              {shown.slice(0, drawn).map((q) => (
                <div key={q.id} className={picked ? "shelf-card picking" : "shelf-card"}>
                  {card(q)}
                  {picked && (
                    <label className="shelf-pick">
                      <input type="checkbox" checked={picked.has(q.id)} onChange={() => pick(q.id)} />
                      <span className="sr-only">{say("Select {title}", { title: q.title })}</span>
                    </label>
                  )}
                </div>
              ))}
            </div>
            {shown.length > drawn && (
              <div className="row">
                <button type="button" className="btn btn-light" onClick={() => setDrawn(drawn + CARDS_AT_ONCE)}>{say("Show more")}</button>
              </div>
            )}
          </section>
        </div>
      )}
      {naming && (
        <FolderNameDialog folder={naming === "new" ? undefined : naming} onClose={() => setNaming(null)}
                          onSaved={(id) => { if (naming === "new") open({ show: "all", folderId: id }); }} />
      )}
      {sharing && <SharingWindow {...sharing} onSaved={async () => { await reload(); }} onClose={() => setSharing(null)} />}
      {confirmDialog}
    </div>
  );
}

/** The teacher's folders: a list beside the quizzes, a row above them on a tablet, one picker on a phone. */
function Folders({ folders, counts, show, folderId, onOpen, onNew }: {
  folders: Folder[];
  counts: Map<string, number>;
  show: Show;
  folderId: string | null;
  onOpen: (folderId: string | null) => void;
  onNew: () => void;
}) {
  const say = useSay();
  const label = (f: Folder) => f.name + " (" + (counts.get(f.folderId) ?? 0) + ")" + (isShared(f) ? " · " + say("Shared") : "");
  return (
    <div className="shelf-folders">
      {folders.length > 0 && (
        <>
          <nav aria-label={say("Folders")}>
            <Link href={shelfAddress({ show, folderId: null })} scroll={false} prefetch={false} aria-current={folderId === null ? "page" : undefined}>
              {say("Every folder")}</Link>
            {folders.map((f) => (
              <Link key={f.folderId} href={shelfAddress({ show, folderId: f.folderId })} scroll={false} prefetch={false}
                    aria-current={f.folderId === folderId ? "page" : undefined}>
                <FolderIcon aria-hidden="true" /><bdi>{f.name}</bdi>{isShared(f) && <SharedMark />}<span className="muted">{counts.get(f.folderId) ?? 0}</span></Link>
            ))}
          </nav>
          <select aria-label={say("Folder")} value={folderId ?? ""} onChange={(e) => onOpen(e.target.value || null)}>
            <option value="">{say("Every folder")}</option>
            {folders.map((f) => <option key={f.folderId} value={f.folderId}>{label(f)}</option>)}
          </select>
        </>
      )}
      <button type="button" className="btn btn-light" onClick={onNew}><FolderPlus aria-hidden="true" />{say("New folder")}</button>
      {folders.length === 0 && <p className="muted">{say("Folders keep quizzes together by topic, unit or class.")}</p>}
    </div>
  );
}

function NothingHere({ show, inFolder, whenNone }: { show: Show; inFolder: boolean; whenNone: ReactNode }) {
  const say = useSay();
  if (show === "favourites") {
    return <EmptyState icon={Star} title={say("No favourites here yet")}>{say("Choose Add to favourites in a quiz's ⋯ menu, here or in the library.")}</EmptyState>;
  }
  if (show === "drafts") return <EmptyState icon={Pencil} title={say("No drafts here")}>{say("A quiz you have not published yet shows here.")}</EmptyState>;
  if (show === "shared") {
    return <EmptyState icon={Copy} title={say("Nothing shared with you here")}>{say("Quizzes your colleagues share with the school's staff show here.")}</EmptyState>;
  }
  if (show === "stories") {
    return (
      <EmptyState icon={BookOpenText} title={say(inFolder ? "No stories in this folder" : "Write your first story")}
                  action={<Link className="btn btn-primary" href="/teacher/quiz/new?kind=story">{say("Write a story")}</Link>}>
        {say("A story is made of pages with words, pictures and videos, and check questions between them. Students read it at their own pace.")}
      </EmptyState>
    );
  }
  if (inFolder) {
    return <EmptyState icon={FolderIcon} title={say("This folder is empty")}>{say("Choose Move to folder in a quiz's ⋯ menu, or select several quizzes and move them together.")}</EmptyState>;
  }
  return whenNone;
}
