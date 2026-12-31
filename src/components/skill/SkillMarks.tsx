"use client";

import { Star } from "lucide-react";
import { useSay } from "@/lib/say";
import { MOST_STARS, starsFor } from "@/lib/skillGames/grade";
import { FULL_MARKS } from "@/lib/skillGames/round";
import "@/theme/skill-games.css";

/** 0 to 5 stars for a share of the marks. */
export function Stars({ percent }: { percent: number }) {
  const say = useSay();
  const stars = starsFor(percent);
  return (
    <span className="sk-stars" role="img" aria-label={say("Stars: {n} of {total}.", { n: stars, total: MOST_STARS })}>
      {Array.from({ length: MOST_STARS }, (_, i) => <Star key={i} aria-hidden="true" className={i < stars ? "is-on" : ""} />)}
    </span>
  );
}

/** A round's marks with its stars, on the student's result. */
export function SkillMarks({ marks }: { marks: number }) {
  const say = useSay();
  return (
    <p className="sk-marks">
      <Stars percent={(marks / FULL_MARKS) * 100} />
      <b>{say("{n} of {total} marks", { n: marks, total: FULL_MARKS })}</b>
    </p>
  );
}

/** The stars for the whole quiz, at its end. */
export function QuizStars({ percent }: { percent: number }) {
  return <p className="sk-marks"><Stars percent={percent} /></p>;
}
