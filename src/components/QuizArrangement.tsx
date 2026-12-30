"use client";

import { createContext, type FormEvent, type ReactNode, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { FolderInput, Star, UsersRound } from "lucide-react";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { FloatingInput } from "@/components/ui/FloatingField";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { useMe } from "@/lib/me";
import { type Arrangement, type ChosenQuizzes, type Folder, inBatches, inReadingOrder, isShared, MAX_FOLDER_NAME } from "@/lib/quizFolders";
import { useNewestLoad } from "@/lib/useNewestLoad";
import { useSay } from "@/lib/say";

interface QuizArrangement {
  /** Null while it loads. */
  arrangement: Arrangement | null;
  error: string | null;
  reload: () => Promise<void>;
  /** Gives the reason when it fails, for the screen to show beside the quiz; null when it worked. */
  setFavourite: (chosen: ChosenQuizzes, favourite: boolean) => Promise<string | null>;
  /** Asks for the folder, then moves the quizzes; {@code from}: where they are now, see {@link Moving}. */
  askWhereToMove: (chosen: ChosenQuizzes, from: Moving["from"], onMoved?: () => void) => void;
  /** Goes up when a change was refused: a quiz may have been deleted elsewhere, so a page's own lists are out of date. */
  refusals: number;
}

const ArrangementContext = createContext<QuizArrangement | null>(null);

/** The teacher's folders and favourites, or null where they are not offered. */
export function useQuizArrangement(): QuizArrangement | null {
  return useContext(ArrangementContext);
}

/** Gives the quiz cards inside it the teacher's folders and favourites, when the server has them switched on. */
export function QuizArrangementProvider({ children }: { children: ReactNode }) {
  return useMe().quizFolders ? <LoadedArrangement>{children}</LoadedArrangement> : children;
}

function LoadedArrangement({ children }: { children: ReactNode }) {
  const say = useSay();
  const [arrangement, setArrangement] = useState<Arrangement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [moving, setMoving] = useState<Moving | null>(null);
  const [refusals, setRefusals] = useState(0);

  const startLoad = useNewestLoad();
  const reload = useCallback(async () => {
    const isNewest = startLoad();
    try {
      const loaded = await api<Arrangement>("/api/v1/content/arrangement");
      if (!isNewest()) return;
      setArrangement(inReadingOrder(loaded));
      setError(null);
    } catch (e) {
      if (isNewest()) setError(e instanceof ApiError ? e.message : "IS Quiz could not load your folders and favourites.");
    }
  }, [startLoad]);
  useEffect(() => { void reload(); }, [reload]);

  const setFavourite = useCallback(async (chosen: ChosenQuizzes, favourite: boolean) => {
    let failure: string | null = null;
    try {
      await changeInBatches(chosen, (batch) => api("/api/v1/content/arrangement/favourite", { method: "PUT", body: { ...batch, favourite } }));
      toast(favourite ? say("Added to your favourites.") : say("Taken out of your favourites."));
    } catch (e) {
      failure = e instanceof ApiError ? e.message : "IS Quiz could not change your favourites.";
      setRefusals((n) => n + 1);
    }
    await reload();
    return failure;
  }, [reload, say]);

  const askWhereToMove = useCallback((chosen: ChosenQuizzes, from: Moving["from"], onMoved?: () => void) =>
    setMoving({ chosen, from, onMoved }), []);

  const moveRefused = useCallback(async () => {
    setRefusals((n) => n + 1);
    await reload();
  }, [reload]);

  const value = useMemo(() => ({ arrangement, error, reload, setFavourite, askWhereToMove, refusals }),
    [arrangement, error, reload, setFavourite, askWhereToMove, refusals]);
  return (
    <ArrangementContext.Provider value={value}>
      {children}
      {moving && <MoveDialog {...moving} folders={arrangement?.folders ?? []} onChanged={reload} onRefused={moveRefused}
                             onClose={() => setMoving(null)} />}
    </ArrangementContext.Provider>
  );
}

/** The API's answer to moving a private quiz into a shared folder before the teacher said yes to sharing it. */
const FOLDER_IS_SHARED = "folder_is_shared";

/** Changes the quizzes a batch at a time. Once one batch is saved, "nothing was changed" is no longer true. */
async function changeInBatches(chosen: ChosenQuizzes, change: (batch: ChosenQuizzes) => Promise<unknown>) {
  for (const [saved, batch] of inBatches(chosen).entries()) {
    try {
      await change(batch);
    } catch (e) {
      if (saved === 0 || !(e instanceof ApiError) || e.code === FOLDER_IS_SHARED) throw e;
      throw new ApiError(e.status, e.code, "Only some of the quizzes were changed. Choose the rest and try again.");
    }
  }
}

/** The two "⋯" menu lines every quiz card shares: favourite and folder. {@code onProblem}: shows why a change failed. */
export function ArrangeMenuItems({ chosen, favourite, folderId, onProblem }: {
  chosen: ChosenQuizzes; favourite: boolean; folderId: string | null; onProblem: (reason: string | null) => void;
}) {
  const say = useSay();
  const arranged = useQuizArrangement();
  if (!arranged?.arrangement) return null;
  return (
    <>
      <button type="button" onClick={async () => onProblem(await arranged.setFavourite(chosen, !favourite))}>
        <Star aria-hidden="true" />{favourite ? say("Remove from favourites") : say("Add to favourites")}</button>
      <button type="button" onClick={() => arranged.askWhereToMove(chosen, folderId)}>
        <FolderInput aria-hidden="true" />{say("Move to folder…")}</button>
    </>
  );
}

interface Moving {
  chosen: ChosenQuizzes;
  /** The folder all of them are in, null when none is in a folder, undefined when they are in different places. */
  from: string | null | undefined;
  onMoved?: () => void;
}

const NO_FOLDER = "";
const NEW_FOLDER = "new";

function MoveDialog({ chosen, from, folders, onMoved, onChanged, onRefused, onClose }: Moving & {
  folders: Folder[];
  onChanged: () => Promise<void>;
  onRefused: () => Promise<void>;
  onClose: () => void;
}) {
  const say = useSay();
  const placeNow = from === null ? NO_FOLDER : from;
  // Quizzes in different places start with nothing chosen: a quick "Move" must not take them all out of their folders.
  const [target, setTarget] = useState(folders.length === 0 ? NEW_FOLDER : placeNow);
  const [name, setName] = useState("");
  const group = useId();
  const count = chosen.quizIds.length + chosen.libraryQuizIds.length;
  const [confirm, confirmDialog] = useConfirm();

  const moveTo = (folderId: string | null, shareAgreed: boolean) => changeInBatches(chosen, (batch) =>
    api("/api/v1/content/arrangement/folder", { method: "PUT", body: { ...batch, folderId, shareAgreed } }));

  /** The server knows best who the folder is shared with now, so it is asked first, and the teacher with its words. */
  async function moveAskingToShare(folderId: string | null) {
    try {
      await moveTo(folderId, false);
    } catch (e) {
      if (!(e instanceof ApiError) || e.code !== FOLDER_IS_SHARED) throw e;
      const agreed = await confirm({ title: say("Share them too?"), message: say.known(e.message), confirmLabel: say("Move and share") });
      if (!agreed) throw new ApiError(e.status, e.code, "Nothing was shared. Choose another folder, or cancel.");
      await moveTo(folderId, true);
    }
  }

  async function move() {
    let folder = folders.find((f) => f.folderId === target) ?? null;
    if (target === NEW_FOLDER) {
      folder = await api<Folder>("/api/v1/content/folders", { method: "POST", body: { name } });
      // Should the move itself fail, trying again must not make the folder twice.
      setTarget(folder.folderId);
      await onChanged();
    } else if (target !== NO_FOLDER && !folder) {
      throw new ApiError(409, "folder_gone", "This folder was deleted, maybe on another device. Nothing was changed.");
    }
    await moveAskingToShare(folder?.folderId ?? null);
    toast(folder ? say("Moved to {folder}.", { folder: folder.name }) : say("Taken out of the folder."));
    await onChanged();
    onMoved?.();
  }

  const choice = (value: string, label: string, shared = false) => (
    <label key={value} className="check folder-choice">
      <input type="radio" name={group} value={value} checked={target === value} onChange={() => setTarget(value)} />
      <span><bdi>{label}</bdi>{shared && <> <SharedMark /></>}</span>
    </label>
  );
  return (
    <>
    <FormDialog title={count === 1 ? say("Move to a folder") : say("Move {count} quizzes to a folder", { count })} submitLabel={say("Move")}
                failure="IS Quiz could not move the quizzes." ready={target !== undefined && target !== placeNow}
                onSubmit={move} onFailure={onRefused} onClose={onClose}>
      <fieldset className="folder-choices">
        <legend className="sr-only">{say("Folder")}</legend>
        {choice(NO_FOLDER, say("No folder"))}
        {folders.map((f) => choice(f.folderId, f.name, isShared(f)))}
        {choice(NEW_FOLDER, say("New folder…"))}
      </fieldset>
      {target === NEW_FOLDER && <FolderNameField value={name} onChange={setName} />}
    </FormDialog>
    {confirmDialog}
    </>
  );
}

/** Says of a folder that colleagues can open it, with an icon and in words. */
export function SharedMark() {
  const say = useSay();
  return <span className="chip"><UsersRound size={14} aria-hidden="true" />{say("Shared")}</span>;
}

/** Names a new folder, or renames {@code folder}. */
export function FolderNameDialog({ folder, onSaved, onClose }: {
  folder?: Folder;
  onSaved: (folderId: string) => void;
  onClose: () => void;
}) {
  const say = useSay();
  const arranged = useQuizArrangement();
  const [name, setName] = useState(folder?.name ?? "");

  async function save() {
    let folderId = folder?.folderId;
    if (folderId) await api("/api/v1/content/folders/" + folderId, { method: "PUT", body: { name } });
    else folderId = (await api<Folder>("/api/v1/content/folders", { method: "POST", body: { name } })).folderId;
    await arranged?.reload();
    onSaved(folderId);
  }

  return (
    <FormDialog title={folder ? say("Rename the folder") : say("New folder")} submitLabel={folder ? say("Save") : say("Create folder")}
                failure="IS Quiz could not save the folder." onSubmit={save} onFailure={arranged?.reload} onClose={onClose}>
      <FolderNameField value={name} onChange={setName} />
    </FormDialog>
  );
}

function FolderNameField({ value, onChange }: { value: string; onChange: (name: string) => void }) {
  const say = useSay();
  return <FloatingInput type="text" label={say("Folder name")} value={value} maxLength={MAX_FOLDER_NAME} required dir="auto"
                        onChange={(e) => onChange(e.target.value)} />;
}

/** A small modal form that stays open, with the reason, when saving fails. */
export function FormDialog({ title, submitLabel, failure, ready = true, onSubmit, onFailure, onClose, children }: {
  title: string;
  submitLabel: string;
  /** Said when the server gave no reason of its own. */
  failure: string;
  /** False while there is nothing to save yet. */
  ready?: boolean;
  onSubmit: () => Promise<void>;
  onFailure?: () => Promise<void>;
  onClose: () => void;
  children: ReactNode;
}) {
  const say = useSay();
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await onSubmit();
      ref.current?.close();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : failure);
      setBusy(false);
      await onFailure?.();
    }
  }

  return (
    <dialog ref={ref} className="dialog" aria-labelledby={titleId} onClose={onClose}>
      <form onSubmit={submit}>
        <div className="dialog-body">
          <h1 id={titleId}>{title}</h1>
          {children}
          {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-light" onClick={() => ref.current?.close()}>{say("Cancel")}</button>
          <button type="submit" className="btn btn-primary" disabled={busy || !ready}>{busy ? say("Saving…") : submitLabel}</button>
        </div>
      </form>
    </dialog>
  );
}
