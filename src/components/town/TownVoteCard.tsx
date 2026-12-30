"use client";

import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { EXTRA_NAMES, type Season, type TownExtra, type TownVote } from "@/lib/classTown";
import type { Scene } from "@/lib/classWorld";
import { useSay } from "@/lib/say";
import { ExtraPicture } from "./TownPicture";

/** The class's open vote: a student votes and may change it; a teacher sees the totals and closes it. {@code onSaved} gets the town after it. */
export function TownVoteCard({ code, vote, teaches, season, onSaved }: {
  code: string; vote: TownVote; teaches: boolean; season: Season; onSaved: (scene: Scene, news: string) => void;
}) {
  const say = useSay();
  const [picked, setPicked] = useState<TownExtra | null>(vote.mine);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const nobodyVoted = vote.votes !== null && vote.votes.every((n) => n === 0);

  async function save(request: () => Promise<Scene>, newsOf: (scene: Scene) => string, failed: string) {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      const scene = await request();
      onSaved(scene, newsOf(scene));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : failed);
    } finally {
      setSaving(false);
    }
  }

  function sendVote(e: React.FormEvent) {
    e.preventDefault();
    if (!picked) {
      setError("Choose one of the three things to vote for.");
      return;
    }
    void save(() => api<Scene>("/api/v1/me/world/" + encodeURIComponent(code) + "/vote", { method: "PUT", body: { round: vote.round, choice: picked } }),
      () => say("Your vote is in."), "Quiz could not save your vote.");
  }

  const closeVote = () => save(
    () => api<Scene>("/api/v1/reports/classes/" + encodeURIComponent(code) + "/world/vote/close", { method: "POST", body: { round: vote.round } }),
    (scene) => say("New in the town square: {thing}.", { thing: say(EXTRA_NAMES[scene.town!.placed[vote.round - 1]]) }), "Quiz could not close the vote.");

  const question = say("What should we build in the town square?");
  return (
    <section className="card stack" aria-labelledby="town-vote-title">
      <h2 id="town-vote-title">{say("Class vote")}</h2>
      {teaches ? (
        <>
          <p>{question}</p>
          <ul className="town-choices">
            {vote.choices.map((choice, i) => (
              <li key={choice}><ExtraPicture extra={choice} season={season} /><b>{say(EXTRA_NAMES[choice])}</b><span>{say("Votes: {n}", { n: vote.votes?.[i] ?? 0 })}</span></li>
            ))}
          </ul>
          <button type="button" className="btn btn-primary" disabled={nobodyVoted} aria-disabled={saving} onClick={() => void closeVote()}>{say("Close the vote and build the winner")}</button>
          <p className="muted">{say(nobodyVoted ? "Nobody has voted yet. Your students vote on this page." : "If two are equal, the first one shown is built. You can't see who voted for what.")}</p>
        </>
      ) : (
        <form className="stack" onSubmit={sendVote}>
          <fieldset className="town-choices">
            <legend>{question}</legend>
            {vote.choices.map((choice) => (
              <label key={choice}>
                <ExtraPicture extra={choice} season={season} />
                <span><input type="radio" name="town-vote" value={choice} checked={picked === choice} onChange={() => setPicked(choice)} />{say(EXTRA_NAMES[choice])}</span>
              </label>
            ))}
          </fieldset>
          <button type="submit" className="btn btn-primary" aria-disabled={saving}>{say(vote.mine ? "Change my vote" : "Send my vote")}</button>
          <p className="muted">
            {vote.mine && say("You voted for: {thing}.", { thing: say(EXTRA_NAMES[vote.mine]) }) + " "}
            {say("Nobody sees who voted for what. You can change your vote until your teacher closes it.")}
          </p>
        </form>
      )}
      {error && <p className="field-error" role="alert">{say.known(error)}</p>}
    </section>
  );
}
