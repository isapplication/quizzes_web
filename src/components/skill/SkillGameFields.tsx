"use client";

import dynamic from "next/dynamic";
import { ListPlus, Play } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { FloatingSelect } from "@/components/ui/FloatingField";
import { ApiError, api } from "@/lib/api";
import { gradeLabel } from "@/lib/content";
import type { EditorPayload, EditorQuestion } from "@/lib/questionTypes";
import { type Phrase, useSay } from "@/lib/say";
import { SKILL_GAMES } from "@/lib/skillGames/games";
import type { SkillGameName } from "@/lib/skillGames/round";
import { type GameChoice, isSameLevel, type LevelView, loadSkillGames } from "@/lib/skillGames/ready";
import { solutionText } from "@/lib/skillGames/solution";
import { OwnLevel } from "./OwnLevel";
import { TryIt } from "./TryIt";
import "@/theme/skill-games.css";

const DIFFICULTIES: Record<string, Phrase> = { easy: "Easy", medium: "Medium", hard: "Hard" };
const CHECK_AFTER_MS = 400;
const LevelPicture = dynamic(() => import("./LevelPicture"), { ssr: false, loading: () => <div className="sk-picture" aria-busy="true" /> });

/** A skill game in the quiz editor: which game, which level, and a try of it as a student would play it. */
export function SkillGameFields({ q, grade, subject, onChange, onAddRelated }: {
  q: EditorQuestion; grade?: number; subject?: string; onChange: (patch: Partial<EditorQuestion>) => void;
  /** Adds these questions behind this one; left out where a quiz can't take them. */
  onAddRelated?: (questions: EditorQuestion[]) => void;
}) {
  const say = useSay();
  const id = useId();
  const [games, setGames] = useState<GameChoice[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  /** What the server said, and about which game and level. */
  const [checked, setChecked] = useState<{ levelKey: string; view: LevelView } | null>(null);
  const [isTrying, setTrying] = useState(false);
  /** Whether the teacher's own values are open; null follows the level: open for an own one. */
  const [isOwnOpen, setOwnOpen] = useState<boolean | null>(null);
  /** The teacher's own level of each game, kept while they look at another one. */
  const [ownLevels, setOwnLevels] = useState<Partial<Record<SkillGameName, Partial<EditorQuestion>>>>({});
  /** Counts the levels put into the fields from outside, so that the fields start afresh. */
  const [takes, setTakes] = useState(0);
  const { game: name, level } = q.payload;
  const setPayload = (patch: EditorPayload) => onChange({ payload: { ...q.payload, ...patch } });

  useEffect(() => {
    let isOpen = true;
    loadSkillGames()
      .then((list) => { if (isOpen) setGames(list); })
      .catch((failed: unknown) => { if (isOpen) setProblem(failed instanceof ApiError ? failed.message : null); });
    return () => { isOpen = false; };
  }, []);

  // Only the server knows whether a level can be solved. It is asked once the teacher pauses.
  const levelKey = JSON.stringify([name, level]);
  // An answer about another game or level is never shown: a game can't draw the level of another one.
  const view = checked?.levelKey === levelKey ? checked.view : null;
  const found = useRef<(view: LevelView) => void>(() => undefined);
  found.current = (answer) => {
    setChecked({ levelKey, view: answer });
    if ((q.payload.levelProblem ?? null) !== answer.problem) setPayload({ levelProblem: answer.problem });
  };
  useEffect(() => {
    if (!name || !level) return;
    let isLatest = true;
    const wait = window.setTimeout(() => {
      api<LevelView>("/api/v1/skill-games/level", { method: "POST", body: { game: name, level } })
        .then((answer) => { if (isLatest) { setProblem(null); found.current(answer); } })
        .catch((failed: unknown) => { if (isLatest) setProblem(failed instanceof ApiError ? failed.message : null); });
    }, CHECK_AFTER_MS);
    return () => { isLatest = false; window.clearTimeout(wait); };
  }, [levelKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!games) return problem ? <p className="hint hint-danger" role="alert">{say.known(problem)}</p> : <p className="hint" aria-busy="true">{say("Loading the games…")}</p>;

  const chosen = games.find((g) => g.game === name) ?? null;
  const readyAt = chosen ? chosen.levels.findIndex((ready) => isSameLevel(ready.level, level)) : -1;

  async function addRelated(game: SkillGameName) {
    const { RELATED_QUESTIONS } = await import("@/lib/skillGames/relatedQuestions");
    onAddRelated?.(structuredClone(RELATED_QUESTIONS[game]));
  }

  /** The question's words and time come with a ready level, unless the teacher wrote their own. */
  function take(game: GameChoice, at: number) {
    keepOwnLevel();
    const ready = game.levels[at];
    const isOwnText = q.text.trim() !== "" && !games!.some((g) => g.levels.some((l) => l.text === q.text));
    onChange({ text: isOwnText ? q.text : ready.text, timeLimitSeconds: ready.seconds, payload: { ...q.payload, game: game.game, level: ready.level, levelProblem: null } });
  }

  function keepOwnLevel() {
    if (name && level && readyAt === -1) setOwnLevels((own) => ({ ...own, [name]: { text: q.text, timeLimitSeconds: q.timeLimitSeconds, payload: q.payload } }));
    setOwnOpen(null);
    setTakes((n) => n + 1);
  }

  function takeOwn(game: SkillGameName) {
    keepOwnLevel();
    onChange(ownLevels[game]!);
  }

  const fits = (g: GameChoice) => (grade == null || (g.gradeMin <= grade && grade <= g.gradeMax)) && (!subject || g.subject === subject);
  const groups: { label: Phrase; games: GameChoice[] }[] = [
    { label: "Fits this quiz", games: games.filter(fits) },
    { label: "Other games", games: games.filter((g) => !fits(g)) },
  ];

  return (
    <fieldset className="type-edits stack">
      <legend>{say("Skill game")}</legend>
      {groups.filter((group) => group.games.length > 0).map((group) => (
        <div key={group.label} role="group" aria-label={say(group.label)}>
          <p className="sk-group">{say(group.label)}</p>
          <div className="sk-choices">
            {group.games.map((g) => (
              <button key={g.game} type="button" className="sk-choice" aria-pressed={g.game === name} onClick={() => { if (g.game !== name) { if (ownLevels[g.game]) takeOwn(g.game); else take(g, 0); } }}>
                <strong>{say(SKILL_GAMES[g.game].title)}</strong>
                <span>{say(SKILL_GAMES[g.game].practises)}</span>
                <small>{say.known(g.subject)} · {say("Grades {from} to {to}", { from: g.gradeMin, to: g.gradeMax })}</small>
              </button>
            ))}
          </div>
        </div>
      ))}

      {chosen && level && (
        <>
          <FloatingSelect id={id + "-level"} label={say("Level")} value={readyAt === -1 ? "own" : String(readyAt)}
                          onChange={(e) => { if (e.target.value !== "own") take(chosen, Number(e.target.value)); else if (readyAt !== -1) takeOwn(chosen.game); }}>
            {(readyAt === -1 || ownLevels[chosen.game]) && <option value="own">{say("Your own values")}</option>}
            {Object.entries(DIFFICULTIES).map(([difficulty, label]) => (
              <optgroup key={difficulty} label={say(label)}>
                {chosen.levels.map((ready, i) => ready.difficulty === difficulty && (
                  <option key={i} value={i}>{say("Level {n}", { n: i + 1 })}: {ready.text}</option>
                ))}
              </optgroup>
            ))}
          </FloatingSelect>
          <details className="sk-own" open={isOwnOpen ?? readyAt === -1} onToggle={(e) => setOwnOpen(e.currentTarget.open)}>
            <summary>{say("Set your own values")}</summary>
            <OwnLevel key={chosen.game + takes} game={chosen.game} level={level} onChange={(next) => setPayload({ level: next })} />
          </details>
          {problem && <p className="hint hint-danger" role="alert">{say.known(problem)}</p>}
          <div role="status">
            {view?.problem && <p className="hint hint-danger">{say.known("This level can't be played yet: " + view.problem + ".")}</p>}
            {view?.shown && <p className="hint">{say("One way to solve it: {way}", { way: solutionText(view.solution, say) ?? "–" })}</p>}
          </div>
          {view?.shown && <LevelPicture game={chosen.game} level={view.shown} />}
          <button type="button" className="btn btn-primary" disabled={!view?.shown} onClick={() => setTrying(true)}><Play aria-hidden="true" />{say("Try it")}</button>
          {onAddRelated && (
            <div>
              <button type="button" className="btn btn-secondary" onClick={() => void addRelated(chosen.game)}><ListPlus aria-hidden="true" />{say("Add 5 related questions")}</button>
              <p className="hint">{say("They come after this game and practise the same skill. You can change each one.")}</p>
            </div>
          )}
          {isTrying && view?.shown && <TryIt game={chosen} level={level} shown={view.shown} question={q.text} onClose={() => setTrying(false)} />}
        </>
      )}
    </fieldset>
  );
}
