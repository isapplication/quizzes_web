"use client";

import { type RefObject, useCallback, useEffect, useState } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/ConfirmDialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { toast } from "@/components/ui/Toast";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { keepFocus } from "@/lib/keepFocus";
import { pageTag } from "@/lib/pageTag";
import type { TrashedQuiz } from "@/lib/quizFolders";
import { useNewestLoad } from "@/lib/useNewestLoad";
import { useReturnToPage } from "@/lib/useReturnToPage";
import { useSay } from "@/lib/say";

const QUIZZES = "/api/v1/content/quizzes/";

/**
 * The teacher's deleted quizzes: each can be restored for 30 days. {@code onRestored} loads the other lists again.
 * {@code restoredOutside}: how many were restored with "Undo" instead of here; the trash loads again when it changes.
 */
export function QuizTrash({ heading, restoredOutside, onRestored }: {
  heading: RefObject<HTMLHeadingElement | null>;
  restoredOutside: number;
  onRestored: () => void;
}) {
  const say = useSay();
  const [trash, setTrash] = useState<TrashedQuiz[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  const startLoad = useNewestLoad();
  const load = useCallback(async () => {
    const isNewest = startLoad();
    try {
      const loaded = await api<TrashedQuiz[]>(QUIZZES + "trash");
      if (!isNewest()) return;
      setTrash(loaded);
      setError(null);
    } catch (e) {
      if (isNewest()) setError(e instanceof ApiError ? e.message : "IS Quiz could not load your trash.");
    }
  }, [startLoad]);
  useEffect(() => { void load(); }, [load, restoredOutside]);
  useReturnToPage(load);

  async function change(send: () => Promise<unknown>, done: string, failure: string) {
    setBusy(true);
    let reason: string | null = null;
    try {
      await send();
      keepFocus(heading.current);
      setTimeout(() => toast(done), 100);
    } catch (e) {
      reason = e instanceof ApiError ? e.message : failure;
    }
    await load();
    if (reason) setError(reason);
    setBusy(false);
    keepFocus(heading.current);
  }

  async function restore(q: TrashedQuiz) {
    await change(() => api(QUIZZES + q.quizId + "/restore", { method: "POST" }),
      q.shared ? say("\"{title}\" is back in your quizzes, and shared with colleagues as before.", { title: q.title })
        : say("\"{title}\" is back in your quizzes.", { title: q.title }), "IS Quiz could not restore the quiz.");
    onRestored();
  }

  async function deleteNow(q: TrashedQuiz) {
    const sure = await confirm({
      title: say("Delete \"{title}\" now?", { title: q.title }), message: say("You can't undo this. Results of games and homework that used it stay in your reports."),
      confirmLabel: say("Delete now"), danger: true,
    });
    if (sure) await change(() => api(QUIZZES + q.quizId + "/forever", { method: "DELETE" }),
      say("\"{title}\" was deleted for good.", { title: q.title }), "IS Quiz could not delete the quiz.");
  }

  async function empty() {
    const sure = await confirm({
      title: say("Empty your trash?"), message: say("Every quiz in it is deleted for good. You can't undo this. Results of games and homework that used them stay in your reports."),
      confirmLabel: say("Empty the trash"), danger: true,
    });
    if (sure) await change(() => api(QUIZZES + "trash/empty", { method: "POST" }), say("Your trash is empty."), "IS Quiz could not empty your trash.");
  }

  const title = <h2 ref={heading} tabIndex={-1}>{say("Trash")}</h2>;
  if (!trash) {
    return <div className="stack">{title}{error ? <ErrorState message={error} onRetry={load} /> : <LoadingState label={say("Loading your trash")} />}</div>;
  }
  return (
    <div className="stack">
      {title}
      {error && <ErrorState message={error} />}
      {trash.length === 0
        ? <EmptyState icon={Trash2} title={say("Your trash is empty")}>{say("A quiz you delete stays here for 30 days, so you can restore it.")}</EmptyState>
        : (
          <>
            <div className="row trash-head">
              <p className="muted">{say("A deleted quiz stays here for 30 days, then it is deleted for good.")}</p>
              <button type="button" className="btn btn-light" disabled={busy} onClick={empty}>{say("Empty the trash")}</button>
            </div>
            <ul className="trash-list">
              {trash.map((q) => (
                <li key={q.quizId} className="card">
                  <div>
                    <h3><bdi>{q.title}</bdi></h3>
                    <p className="muted">
                      {say.known(q.subject)} · {say.known(gradeLabel(q.grade, say))} · {q.questionCount === 1 ? say("1 question") : say("{questionCount} questions", { questionCount: q.questionCount })}
                    </p>
                    <p className="muted">
                      {q.deletedBy
                        ? say("Deleted on {date} by {name}", { date: new Date(q.deletedAt).toLocaleDateString(pageTag()), name: q.deletedBy })
                        : say("Deleted on {date}", { date: new Date(q.deletedAt).toLocaleDateString(pageTag()) })}
                    </p>
                  </div>
                  <span className={q.daysLeft <= 3 ? "chip chip-warn" : "chip"}>
                    {q.daysLeft <= 1 ? say("Last day") : say("{n} days left", { n: q.daysLeft })}</span>
                  <div className="row trash-actions">
                    <button type="button" className="btn btn-primary" disabled={busy} onClick={() => restore(q)}>
                      <RotateCcw aria-hidden="true" />{say("Restore")}<span className="sr-only"> {q.title}</span></button>
                    <button type="button" className="btn btn-light" disabled={busy} onClick={() => deleteNow(q)}>
                      {say("Delete now")}<span className="sr-only"> {q.title}</span></button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      {confirmDialog}
    </div>
  );
}

/** In place of a quiz's page once it was deleted: its owner can restore it here, anyone else is told. */
export function DeletedQuiz({ quizId, onRestored }: { quizId: string; onRestored: () => void }) {
  const say = useSay();
  const [inMyTrash, setInMyTrash] = useState<TrashedQuiz | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<TrashedQuiz[]>(QUIZZES + "trash").then((trash) => setInMyTrash(trash.find((q) => q.quizId === quizId) ?? null))
      .catch(() => setInMyTrash(null));
  }, [quizId]);

  async function restore() {
    try {
      await api(QUIZZES + quizId + "/restore", { method: "POST" });
      onRestored();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not restore the quiz.");
    }
  }

  return (
    <div className="stack">
      {error && <ErrorState message={error} />}
      {inMyTrash
        ? <EmptyState icon={Trash2} title={say("This quiz is in your trash")}
                      action={<button type="button" className="btn btn-primary" onClick={restore}><RotateCcw aria-hidden="true" />{say("Restore")}</button>}>
            <bdi>{inMyTrash.title}</bdi></EmptyState>
        : <EmptyState icon={Trash2} title={say("This quiz was deleted.")} />}
    </div>
  );
}
