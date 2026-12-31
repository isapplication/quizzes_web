"use client";

import type { ReportQuestion } from "@/components/QuestionResult";
import { pageTag } from "@/lib/pageTag";
import { useSay } from "@/lib/say";
import { SKILL_GAMES } from "@/lib/skillGames/games";
import { gradeLetter } from "@/lib/skillGames/grade";
import { FULL_MARKS } from "@/lib/skillGames/round";
import { hardestGame, type SkillResults } from "@/lib/skillGames/report";
import { Stars } from "./SkillMarks";
import "@/theme/skill-games.css";

/** The skill games of a quiz in its report: marks and tries for each student, the grade, and the level that stopped the class. */
export function SkillReport({ students, questions }: { students: { name: string; skill?: SkillResults | null }[]; questions: ReportQuestion[] }) {
  const say = useSay();
  const played = students.filter((s): s is { name: string; skill: SkillResults } => s.skill != null);
  const games = questions.filter((q) => q.type === "SKILL_GAME" && q.key?.game);
  if (played.length === 0 || games.length === 0) return null;
  const hardest = hardestGame(games);

  return (
    <section className="stack con-stack-sm" aria-labelledby="skill-report">
      <h2 id="skill-report">{say("Skill games")}</h2>
      <p role="status">
        {hardest
          ? say("Question {n}, {game}, stopped the class: {solved} of {answered} solved it. Go over it together before you move on.", {
            n: hardest.number, game: say(SKILL_GAMES[hardest.game].title), solved: hardest.solved, answered: hardest.answered })
          : say("At least half of the students solved each game.")}
      </p>
      <div className="table-scroll con-table" tabIndex={0} role="region" aria-labelledby="skill-report">
        <table>
          <thead>
            <tr>
              <th scope="col">{say("Name")}</th>
              <th scope="col" className="num">{say("Whole quiz")}</th>
              <th scope="col">{say("Result")}</th>
              {games.map((q) => <th key={q.number} scope="col" className="num">{q.number}. {say(SKILL_GAMES[q.key!.game!].title)}</th>)}
            </tr>
          </thead>
          <tbody>
            {played.map((s, i) => (
              <tr key={i + s.name}>
                <th scope="row">{s.name}</th>
                <td className="num">{(s.skill.percent / 100).toLocaleString(pageTag(), { style: "percent", maximumFractionDigits: 1 })}</td>
                <td><Grade percent={s.skill.percent} /></td>
                {games.map((q) => {
                  const round = s.skill.rounds.find((r) => r.number === q.number);
                  return (
                    <td key={q.number} className="num">
                      {round ? <>{round.marks}/{FULL_MARKS}<span className="con-sub">{say("Tries: {n}", { n: round.tries })}</span></> : "–"}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="hint">{say("A from 90%, B from 80%, C from 70%, D from 60%. The school's gradebook gets the percentage only.")}</p>
    </section>
  );
}

function Grade({ percent }: { percent: number }) {
  const say = useSay();
  return (
    <span className="sk-grade">
      <b>{gradeLetter(percent) ?? say("Needs practice")}</b>
      <Stars percent={percent} />
    </span>
  );
}
