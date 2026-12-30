"use client";

import { useId, useMemo } from "react";
import { type DrawingName, type Season, type Town, type TownExtra, townLine, townStyle } from "@/lib/classTown";
import { useSay } from "@/lib/say";
import { extraMarkup, MAP_SIZE, type Marks, mapMarkup, plotMarkup, STREET_SIZE, streetMarkup } from "./townScenes";
import "@/theme/class-town.css";

/* The markup set below is made in townScenes.ts from our own shapes and theme colours only: no name or text a person typed is in it. */

/**
 * A class's town: the main street for K to 2, else the map. Clicking a building picks it; the list under the picture does the
 * same by keyboard and for a screen reader, so the picture itself is one image with a sentence.
 */
export function TownPicture({ town, season, marks, onPick }: { town: Town; season: Season; marks?: Marks; onPick?: (area: string) => void }) {
  const say = useSay();
  const id = useId();
  const street = townStyle(town.grade) === "little";
  const markup = useMemo(() => (street ? streetMarkup(town, id, marks) : mapMarkup(town, marks)), [town, street, id, marks]);
  const { width, height } = street ? STREET_SIZE : MAP_SIZE;
  return (
    <svg className={onPick ? "town-art town-art-pick" : "town-art"} data-season={season} viewBox={`0 0 ${width} ${height}`} role="img"
         aria-label={say("The class town.") + " " + townLine(town, say)}
         onClick={onPick && ((e) => {
           const area = (e.target as Element).closest<SVGGElement>("[data-area]")?.dataset.area;
           if (area) onPick(area);
         })}
         dangerouslySetInnerHTML={{ __html: markup }} />
  );
}

/** One building at one stage. Decoration: the words beside it say the same. */
export function PlotPicture({ drawing, stage, season }: { drawing: DrawingName; stage: number; season: Season }) {
  const markup = useMemo(() => plotMarkup(drawing, stage), [drawing, stage]);
  return <svg className="town-art" data-season={season} viewBox="10 0 180 186" aria-hidden="true" dangerouslySetInnerHTML={{ __html: markup }} />;
}

/** One thing the class can vote for. Decoration: its name is beside it. */
export function ExtraPicture({ extra, season }: { extra: TownExtra; season: Season }) {
  const markup = useMemo(() => extraMarkup(extra), [extra]);
  return <svg className="town-art" data-season={season} viewBox="10 0 180 186" aria-hidden="true" dangerouslySetInnerHTML={{ __html: markup }} />;
}
