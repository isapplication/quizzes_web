"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppFrame } from "@/components/AppFrame";
import { CharacterAvatar } from "@/components/live/CharacterAvatar";
import { ClassLeagueCard } from "@/components/ClassLeagueCard";
import { PlotPicture, TownPicture } from "@/components/town/TownPicture";
import { TownSettingsCard } from "@/components/town/TownSettingsCard";
import { TownVoteCard } from "@/components/town/TownVoteCard";
import { EmptyState, ErrorState, LoadingState, PageHeader } from "@/components/ui/States";
import { api, ApiError } from "@/lib/api";
import type { Avatar } from "@/lib/avatarItems";
import { BRAND } from "@/lib/brand";
import { extraNews, extraOf, extraOfBuilding } from "@/lib/classExtras";
import {
  BUILT, growLine, howItWorks, introOf, nextToGrow, PLOTS, pretendPlayed, progressOf, type Season, SHINING, STAGE_NAMES, type Town, townLine, townSeason, townStyle,
} from "@/lib/classTown";
import type { Scene } from "@/lib/classWorld";
import { isStaff, useMe } from "@/lib/me";
import { useSpeech } from "@/lib/readAloud";
import { useSay } from "@/lib/say";
import { useExtraNews } from "@/lib/useExtraNews";

const PRETEND_QUESTIONS = 10;

/** IStopia: one class's town, for its students and its teachers. */
export default function ClassTownRoute() {
  return (
    <AppFrame wide>
      <ClassTownPage />
    </AppFrame>
  );
}

function ClassTownPage() {
  const say = useSay();
  const teaches = isStaff(useMe());
  const { classCode } = useParams<{ classCode: string }>();
  const code = decodeURIComponent(classCode);
  const [scene, setScene] = useState<Scene | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loading = teaches ? api<Scene>("/api/v1/reports/classes/" + encodeURIComponent(code) + "/world")
      : api<Scene[]>("/api/v1/me/world").then((mine) => mine.find((s) => s.code === code) ?? null);
    loading.then(setScene).catch((e: unknown) => setError(e instanceof ApiError ? e.message : "Quiz could not load the town."));
  }, [code, teaches]);

  if (error) return <ErrorState message={say.known(error)} />;
  if (scene === undefined) return <LoadingState label={say("Loading the town")} />;
  if (!scene?.town) {
    return <EmptyState title={say("There is no town here")}>{say("This class may have another picture, or its town may be switched off.")}</EmptyState>;
  }
  return <ClassTown key={code} code={code} name={scene.name} real={scene.town} teaches={teaches} onSaved={setScene} />;
}

function ClassTown({ code, name, real, teaches, onSaved }: { code: string; name: string; real: Town; teaches: boolean; onSaved: (scene: Scene) => void }) {
  const say = useSay();
  const { userId } = useMe();
  const [avatar, setAvatar] = useState<Avatar | null>(null);
  const [pretend, setPretend] = useState<Town | null>(null);
  const town = pretend ?? real;
  const [chosen, setChosen] = useState<string>(() => nextToGrow(real).area);
  const [grew, setGrew] = useState<string | undefined>();
  const [news, setNews] = useState({ text: "", count: 0 });
  const detailTitle = useRef<HTMLHeadingElement>(null);
  const season = townSeason(town, new Date());
  const style = townStyle(town.grade);
  const marks = useMemo(() => ({ chosen, grew }), [chosen, grew]);
  const plot = PLOTS.find((p) => p.area === chosen)!;
  const building = town.buildings.find((b) => b.area === chosen)!;

  const showsExtras = town.extras === true;
  const extra = extraOf(plot.area);

  // Which extras this student has. The town never waits for it, and without it the page still says what each building gives.
  useEffect(() => {
    if (showsExtras && !teaches) api<Avatar>("/api/v1/me/avatar").then(setAvatar).catch(() => undefined);
  }, [showsExtras, teaches]);
  const builtHere = useMemo(() => {
    const areas = new Set(real.buildings.filter((b) => b.stage >= BUILT).map((b) => b.area));
    return avatar?.extras?.filter((e) => areas.has(e.area));
  }, [avatar, real]);
  const isWaiting = avatar?.extras?.some((e) => e.key === extra.key && e.earnedAt === null);
  const extraStatus = building.stage < BUILT ? "locked" : isWaiting ? "waiting" : "earned";
  const newExtras = useExtraNews("town", userId, builtHere);

  /** For a screen reader. Each piece of news is a new element, so the same words twice ("Saved.") are read out twice. */
  const announce = (text: string) => setNews((last) => ({ text, count: last.count + 1 }));

  function pick(area: string) {
    const picked = PLOTS.find((p) => p.area === area)!;
    setChosen(area);
    setGrew(undefined);
    announce(say(picked.name) + ". " + growLine(town.buildings.find((b) => b.area === area)!, town, say));
  }

  function saved(scene: Scene, whatHappened: string) {
    onSaved(scene);
    setGrew(undefined);
    announce(whatHappened);
  }

  /** A closed vote takes its card and the pressed button away, so the reader goes on at the building above it. */
  function voteSaved(scene: Scene, whatHappened: string) {
    saved(scene, whatHappened);
    if (scene.town?.vote?.round !== real.vote?.round) detailTitle.current?.focus();
  }

  /** From the list: on a narrow page the building's card is far above, so take the reader to it. */
  function pickFromList(area: string) {
    pick(area);
    const title = detailTitle.current;
    if (title && (title.getBoundingClientRect().top < 0 || title.getBoundingClientRect().top > window.innerHeight)) title.focus();
  }

  function pretendGame() {
    const after = pretendPlayed(town, chosen, PRETEND_QUESTIONS);
    const next = after.buildings.find((b) => b.area === chosen)!;
    setPretend(after);
    setGrew(next.stage > building.stage || style === "little" ? chosen : undefined);
    if (next.stage === building.stage) {
      announce(growLine(next, after, say));
      return;
    }
    const grown = say("{building} grew: {stage}.", { building: say(plot.name), stage: say(STAGE_NAMES[next.stage]) });
    announce(showsExtras && building.stage < BUILT && next.stage >= BUILT ? grown + " " + extraOfBuilding(plot.area, "earned", say) : grown);
  }

  const picture = <TownPicture town={town} season={season} marks={marks} onPick={pick} />;
  return (
    <div className="stack town-page" data-style={style}>
      <PageHeader crumbs={[teaches ? { href: "/teacher/reports", label: "Reports" } : { href: "/home", label: "Home" }]}
                  title={style === "little" ? say("Our town") : BRAND.town + ": " + name} description={say(introOf(town))}
                  action={style === "little" ? <HearIt text={[say("Our town"), say(introOf(town)), townLine(town, say)].join(". ")} /> : undefined} />
      <p className="sr-only" role="status"><span key={news.count}>{news.text}</span></p>
      {newExtras.length > 0 && <p className="alert alert-success" role="status">{extraNews(newExtras, town.grade, say)}</p>}
      {pretend && (
        <div className="alert alert-warning row" style={{ justifyContent: "space-between" }}>
          <span>{say("This is a pretend town. Nothing is saved.")}</span>
          <button type="button" className="btn btn-light" onClick={() => { setPretend(null); setGrew(undefined); }}>{say("Show the real town")}</button>
        </div>
      )}
      <div className={style === "little" ? "town-layout town-layout-street" : "town-layout"}>
        <section className="card town-card" aria-label={say("The class town.")}>
          {style === "little" ? <div className="street-scroll" tabIndex={0} role="group" aria-label={say("Main street, scrolls sideways")}>{picture}</div> : picture}
          <p>{townLine(town, say)}</p>
        </section>
        <div className="town-side">
          <section className="card stack town-detail" aria-label={say(plot.name)}>
            <h2 ref={detailTitle} tabIndex={-1}>{say(plot.name)}</h2>
            <p className="muted">{say(plot.area)}{style !== "little" && " · " + say(STAGE_NAMES[building.stage])}</p>
            <NowAndNext drawing={plot.drawing} stage={building.stage} season={season} />
            <div className="grow-bar" aria-hidden="true"><i style={{ scale: progressOf(building, town.stageFrom).toFixed(2) + " 1" }} /></div>
            <p>{growLine(building, town, say)}</p>
            {showsExtras && (
              <p className="town-extra">
                <CharacterAvatar character={avatar?.character ?? 0} item={extra.key} size={64} />
                <span>{extraOfBuilding(plot.area, extraStatus, say)}</span>
              </p>
            )}
            {teaches && building.stage < SHINING && (
              <button type="button" className="btn btn-primary" onClick={pretendGame}>{say("Pretend we played {subject}", { subject: say(plot.area) })}</button>
            )}
          </section>
          {real.vote && !pretend && (
            <TownVoteCard key={real.vote.round} code={code} vote={real.vote} teaches={teaches} season={season}
                          onSaved={voteSaved} />
          )}
          {teaches && !pretend && <TownSettingsCard code={code} town={real} onSaved={saved} />}
        </div>
        <section className="town-buildings" aria-labelledby="town-buildings-title">
          <h2 id="town-buildings-title">{say(style === "little" ? "Our buildings" : "Buildings")}</h2>
          <ul className="town-list">
            {PLOTS.map((p) => {
              const stage = town.buildings.find((b) => b.area === p.area)?.stage ?? 0;
              return (
                <li key={p.area}>
                  <button type="button" aria-pressed={p.area === chosen} onClick={() => pickFromList(p.area)}>
                    <PlotPicture drawing={p.drawing} stage={stage} season={season} />
                    <span><b>{say(p.name)}</b><small>{say(p.area)}</small>{style !== "little" && <small>{say(STAGE_NAMES[stage])}</small>}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
      {style === "middle" && real.settings.place && <ClassLeagueCard classCode={teaches ? code : undefined} only={teaches ? undefined : code} heading="Neighbouring towns" />}
      <details className="card town-how">
        <summary>{say("How {town} works", { town: BRAND.town })}</summary>
        <ul>
          {howItWorks(town).map((line) => <li key={line}>{say(line)}</li>)}
          {teaches && <li>{say("Teachers: press “Pretend we played” to see a building grow. Nothing is saved.")}</li>}
        </ul>
      </details>
    </div>
  );
}

function NowAndNext({ drawing, stage, season }: { drawing: (typeof PLOTS)[number]["drawing"]; stage: number; season: Season }) {
  const say = useSay();
  return (
    <div className="now-next">
      <figure><PlotPicture drawing={drawing} stage={stage} season={season} /><figcaption>{say("Now")}</figcaption></figure>
      {stage < SHINING && <figure><PlotPicture drawing={drawing} stage={stage + 1} season={season} /><figcaption>{say("Next")}</figcaption></figure>}
    </div>
  );
}

/** For children who cannot read yet. Hidden on a device that has no voice. */
function HearIt({ text }: { text: string }) {
  const say = useSay();
  const { ready, speaking, say: speak, stop } = useSpeech();
  if (!ready) return null;
  return <button type="button" className="btn" onClick={() => (speaking ? stop() : speak(text))}>{speaking ? say("Stop") : say("Hear it")}</button>;
}
