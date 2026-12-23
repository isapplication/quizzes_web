"use client";

import { useId, useState } from "react";
import { FloatingInput } from "@/components/ui/FloatingField";
import { api, ApiError } from "@/lib/api";
import { earnedText, gradeRequest, MAX_NOTE, MAX_SCORE } from "@/lib/teacherGrade";
import { useSay } from "@/lib/say";
import { AnswerMarkSheet } from "./AnswerMarkSheet";

/**
 * Gap 21: one student's score on the teacher's results page, with "Adjust" to set it by hand and a note. A hand-set
 * score shows the earned one beside it, and "Use earned score" takes it back.
 */
export function GradeCell({ assignmentId, attemptId, name, score, earnedScore, note, onSaved }: {
  assignmentId: string;
  attemptId: string;
  name: string;
  score: number;
  earnedScore?: number | null;
  note?: string | null;
  onSaved: () => void;
}) {
  const say = useSay();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [marking, setMarking] = useState(false);
  const [scoreText, setScoreText] = useState(String(score));
  const [noteText, setNoteText] = useState(note ?? "");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const earned = earnedText(earnedScore);

  async function send(body: { score: number | null; note: string | null }) {
    setBusy(true);
    setProblem(null);
    try {
      await api("/api/v1/assignments/" + assignmentId + "/attempts/" + attemptId + "/grade", { method: "PUT", body });
      setOpen(false);
      onSaved();
    } catch (e) {
      setProblem(e instanceof ApiError ? e.message : "Quiz could not save the score. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function save() {
    const r = gradeRequest(scoreText, noteText);
    if (!r.ok) { setProblem(r.problem); return; }
    void send(r.body);
  }

  return (
    <div className="grade-cell">
      <span><strong>{score}</strong>{earned && <> <span className="chip" title={say("The score the student earned; yours is shown")}>{earned}</span></>}</span>
      {note && !open && <p className="hint" style={{ margin: "2px 0 0" }}>{say.known(note)}</p>}
      {!open ? (
        <button type="button" className="btn btn-light btn-sm" onClick={() => { setScoreText(String(score)); setNoteText(note ?? ""); setOpen(true); }}
                aria-label={say("Adjust the score of {name}, now {score}", { name, score })}>{say("Adjust")}</button>
      ) : (
        <form className="stack" onSubmit={(e) => { e.preventDefault(); save(); }} aria-describedby={problem ? id + "-p" : undefined}>
          <FloatingInput id={id + "-s"} label={say("Score for {name}", { name })} type="text" inputMode="numeric"
                         maxLength={String(MAX_SCORE).length} value={scoreText}
                         onChange={(e) => setScoreText(e.target.value)} />
          <FloatingInput id={id + "-n"} label={say("Note for you (optional)")} type="text" maxLength={MAX_NOTE}
                         value={noteText} onChange={(e) => setNoteText(e.target.value)} />
          {problem && <p className="field-error" id={id + "-p"} role="alert">{say.known(problem)}</p>}
          <div className="row">
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>{busy ? say("Saving…") : say("Save")}</button>
            {earnedScore != null && (
              <button type="button" className="btn btn-light btn-sm" disabled={busy} onClick={() => void send({ score: null, note: null })}>{say("Use earned score")}</button>
            )}
            <button type="button" className="btn btn-light btn-sm" disabled={busy} onClick={() => { setOpen(false); setProblem(null); }}>{say("Cancel")}</button>
          </div>
        </form>
      )}
      {/* Part run P13: mark the answers one by one. */}
      <button type="button" className="btn btn-light btn-sm" aria-expanded={marking}
              onClick={() => setMarking((m) => !m)}>{marking ? say("Close answers") : say("Mark answers")}</button>
      {marking && <AnswerMarkSheet assignmentId={assignmentId} attemptId={attemptId} onSaved={onSaved} />}
    </div>
  );
}
