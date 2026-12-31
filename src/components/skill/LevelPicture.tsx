"use client";

import { useSay } from "@/lib/say";
import type { SkillGameName } from "@/lib/skillGames/round";
import { kitOf } from "./games";

/** The flat picture of a level before the first try, for the teacher who sets its values. */
export default function LevelPicture({ game, level }: { game: SkillGameName; level: unknown }) {
  const say = useSay();
  const kit = kitOf(game);
  return (
    <div className="sk-picture">
      <div className="sk-flat"><kit.Picture level={level} work={kit.begin(level, [])} tries={[]} isSolved={false} say={say} /></div>
    </div>
  );
}
