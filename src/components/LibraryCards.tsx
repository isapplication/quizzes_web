"use client";

import Link from "next/link";
import { FloatingTextarea } from "@/components/ui/FloatingField";
import { useRouter } from "next/navigation";
import { Copy, Eye, ListChecks, Play, Send } from "lucide-react";
import { useRef, useState } from "react";
import { HowItPlays } from "@/components/HowToPlay";
import { ArrangeMenuItems, useQuizArrangement } from "@/components/QuizArrangement";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { SubjectCover } from "@/components/ui/SubjectCover";
import { api, ApiError } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import { HOW_TO_PLAY } from "@/lib/howToPlay";
import { FAVOURITE_MARK } from "@/lib/quizFolders";
import { useSay } from "@/lib/say";
import { FORMAT_LABEL, LibraryCard, originLabel, partsLabel, REPORT_REASONS } from "@/lib/library";

/**
 * One library quiz as a card: the title links to its preview (the whole card is clickable), and Host and "Edit a copy"
 * are their own buttons. Hosting plays the library quiz in place; "Edit a copy" makes the teacher's own draft. An
 * activity can't be hosted or edited: its card leads to its preview, where it is assigned.
 */
export function LibraryQuizCard({ quiz, showGrade = false }: { quiz: LibraryCard; showGrade?: boolean }) {
  const say = useSay();
  const router = useRouter();
  const [busy, setBusy] = useState<"host" | "copy" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function host(test = false) {
    setBusy("host");
    setError(null);
    try {
      const game = await api<{ pin: string }>("/api/v1/live/games", { method: "POST", body: { libraryQuizId: quiz.libraryQuizId } });
      // The self-test page shows its test students in frames, which its own page policy allows: a full load applies it.
      if (test) window.location.assign("/teacher/host/" + game.pin + "/test");
      else router.push("/teacher/host/" + game.pin);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "The game could not start. Please try again.");
      setBusy(null);
    }
  }

  async function copy() {
    setBusy("copy");
    setError(null);
    try {
      const r = await api<{ quizId: string }>("/api/v1/library/quizzes/" + quiz.libraryQuizId + "/copy", { method: "POST" });
      router.push("/teacher/quiz/" + r.quizId + "/edit");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not copy this quiz. Please try again.");
      setBusy(null);
    }
  }

  const arrangement = useQuizArrangement()?.arrangement;
  const saved = arrangement?.saved.find((s) => s.libraryQuizId === quiz.libraryQuizId);
  const arrange = <ArrangeMenuItems chosen={{ quizIds: [], libraryQuizIds: [quiz.libraryQuizId] }} favourite={saved?.favourite ?? false}
                                    folderId={saved?.folderId ?? null} onProblem={setError} />;
  const labels = [quiz.format ? FORMAT_LABEL[quiz.format] : "Quiz", ...(showGrade ? [gradeLabel(quiz.grade, say)] : []),
    ...(saved?.favourite ? [FAVOURITE_MARK] : [])];
  return (
    <article className="library-card">
      <SubjectCover subject={quiz.subject} format={quiz.format} labels={labels} />
      <div className="library-card-body">
        <h3><Link className="card-link" href={"/library/" + quiz.libraryQuizId}>{quiz.title}</Link></h3>
        {saved?.favourite && <p className="sr-only">{say("Favourite")}</p>}
        <p className="muted">{quiz.courseName}{quiz.unit && <> · {quiz.unit}</>}</p>
        <p className="library-card-facts">
          <span><ListChecks aria-hidden="true" />{say.known(partsLabel(quiz))}</span>
          {quiz.origin === "SAMPLE" && <span className="chip chip-warn">{say.known(originLabel(quiz.origin))}</span>}
        </p>
      </div>
      {quiz.kind === "ACTIVITY" ? (
        <footer>
          <Link className="btn btn-primary btn-sm" href={"/library/" + quiz.libraryQuizId + "#assign"}>
            <Send aria-hidden="true" />{say("Assign")}<span className="sr-only"> {quiz.title}</span>
          </Link>
          <Link className="btn btn-ghost btn-sm" href={"/library/" + quiz.libraryQuizId}>{say("Preview")}<span className="sr-only"> {quiz.title}</span>
          </Link>
          {arrangement && <MoreMenu label={say("More for {title}", { title: quiz.title })}>{arrange}</MoreMenu>}
          {error && <p className="library-card-error" role="alert">{say.known(error)}</p>}
        </footer>
      ) : <footer>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => host()} disabled={busy !== null}>
          <Play aria-hidden="true" />{busy === "host" ? say("Starting…") : say("Host")}<span className="sr-only"> {quiz.title}</span>
        </button>
        {/* Host here starts a Classic game (no mode is picked on a card), so the card shows how a Classic game runs. */}
        <HowItPlays game="Classic" how={HOW_TO_PLAY.CLASSIC} of={quiz.title} />
        <MoreMenu label={say("More for {title}", { title: quiz.title })}>
          <Link href={"/library/" + quiz.libraryQuizId}><Eye aria-hidden="true" />{say("Preview")}</Link>
          <button type="button" onClick={() => host(true)} disabled={busy !== null}>
            <Play aria-hidden="true" />{say("Test it yourself")}</button>
          <button type="button" onClick={copy} disabled={busy !== null}>
            <Copy aria-hidden="true" />{busy === "copy" ? say("Copying…") : say("Edit a copy")}
          </button>
          <Link href={"/library/" + quiz.libraryQuizId + "#assign"}><Send aria-hidden="true" />{say("Assign as homework")}</Link>
          {arrange}
        </MoreMenu>
        {error && <p className="library-card-error" role="alert">{say.known(error)}</p>}
      </footer>}
    </article>
  );
}


/**
 * "Report a mistake" on one library question: a native modal dialog with the reason and an optional note. The
 * question is hidden from every school once three different people report it.
 */
export function ReportMistake({ questionId, number, onReported }: {
  questionId: string;
  number: number;
  onReported: (message: string, hidden: boolean) => void;
}) {
  const say = useSay();
  const dialog = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("WRONG_ANSWER");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const titleId = "report-title-" + questionId;

  function open() {
    setError(null);
    dialog.current?.showModal();
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ outcome: string; message: string }>("/api/v1/library/questions/" + questionId + "/report", {
        method: "POST", body: { reason, note: note.trim() || null },
      });
      dialog.current?.close();
      setNote("");
      onReported(r.message, r.outcome === "HIDDEN");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "IS Quiz could not send your report. Please try again.");
    }
    setBusy(false);
  }

  return (
    <>
      <button type="button" className="btn btn-link report-button" onClick={open}>{say("Report a mistake")}<span className="sr-only">{" "}{say("in question {number}", { number })}</span>
      </button>
      <dialog ref={dialog} className="report-dialog" aria-labelledby={titleId}>
        <form className="stack" onSubmit={send}>
          <h2 id={titleId}>{say("Report a mistake in question {number}", { number })}</h2>
          <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 6 }}>
            <legend style={{ fontWeight: 600, marginBottom: 6 }}>{say("What's wrong?")}</legend>
            {REPORT_REASONS.map((r) => (
              <label key={r.value} className="check">
                <input type="radio" name={"reason-" + questionId} value={r.value} checked={reason === r.value}
                       onChange={() => setReason(r.value)} />
                <span>{say.known(r.label)}</span>
              </label>
            ))}
          </fieldset>
          <FloatingTextarea id={"note-" + questionId} label={say("A note for the IS Quiz team (optional)")}
                            rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)}
                            />
          {error && <div className="alert alert-danger" role="alert">{say.known(error)}</div>}
          <div className="row" style={{ gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
            <button type="button" className="btn btn-light" onClick={() => dialog.current?.close()}>{say("Cancel")}</button>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? say("Sending…") : say("Send report")}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
