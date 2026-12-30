import { LookScene } from "@/components/theme/LookScene";
import { Podium } from "@/components/ui/Toys";
import Link from "next/link";
import type { Metadata } from "next";
import { GradeChip } from "@/components/GradeChip";
import { ModeGrid } from "@/components/site/SiteBits";
import { GAME_MODE_COUNT } from "@/lib/siteFeatures";
import { FEATURE_HELP } from "@/lib/howToPlay";
import { GAME_ROADMAP } from "@/lib/roadmap";

export const metadata: Metadata = {
  title: "Games",
  description: GAME_MODE_COUNT + " live game modes for every classroom. Classic speed rounds, team play, accuracy tests, collaborative building, and consent-gated games for older students.",
};

/** What each game really does, in short: the teacher's help (HOW_TO_PLAY) is the long form. No game targets a classmate. */
const CONSENT_GAMES = [
  { name: "Monster Brawl", cat: "COMBAT", text: "The whole class works on one cartoon monster. Every right answer takes its energy down. Empty the bar and the class wins.", mode: "MONSTER_BRAWL" },
  { name: "Laser Tag", cat: "COMBAT", text: "Teams light up targets on their own board with right answers. Lit targets stay lit, and nobody is tagged or out.", mode: "LASER_TAG" },
  { name: "Strike and Shield", cat: "COMBAT", text: "Two to six teams, each behind a wall of blocks. A right answer earns a pick: strike every other wall at once, or shield your own. A wall that falls goes straight back up.", mode: "STRIKE_SHIELD" },
  { name: "Chest Quest", cat: "TAKE", text: "A right answer opens one of three chests: gold, a double, or a take. A take collects a little from the whole class, never from one student.", mode: "CHEST_QUEST" },
  { name: "Code Breaker", cat: "TAKE", text: "A right answer earns credits and one guess at a code. Crack it for a take shared across the whole class. A wrong guess costs nothing.", mode: "CODE_BREAKER" },
  { name: "Gem Rush", cat: "TAKE", text: "A right answer is a choice: collect gems, put up a shield, or take a little from the whole class. Nobody is told who took.", mode: "GEM_RUSH" },
  { name: "Fossil Hunt", cat: "DEDUCTION", text: "Everyone plays under a dinosaur name. Dig for fossils with right answers, and work out which dinosaur holds the Trickster card. A guess names a dinosaur, never a classmate.", mode: "FOSSIL_HUNT" },
  { name: "Trust No One", cat: "DEDUCTION", text: "Play in a small crew under an alias. Share hints, then vote on which alias holds the Decoy card. A vote names an alias, never a classmate.", mode: "TRUST_NO_ONE" },
];

export default function Games() {
  return (
    <>
      <div className="room">
        <LookScene at="room" />
        <div className="wrap">
          <div>
            <p className="kicker"><i />Games</p>
            <h1>{GAME_MODE_COUNT} ways to <em>play and learn</em></h1>
            <p className="lead">Classic speed rounds, collaborative building, team relay, solo arcade, and consent-gated games for schools that want them. Every mode scores on the server, and every result lands in the report.</p>
            <div className="cta"><Link className="btn btn-gold btn-big" href="/sign-up/teacher">Sign up free</Link><Link className="btn btn-ghost btn-big" href="#consent">How consent works</Link></div>
          </div>
          <Podium />
        </div>
      </div>

      <section id="modes">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Core modes</span><h2>Live game modes</h2><p>Pick the mode when you host. Every card says what it trains, its ideal time and who plays.</p></div>
          <ModeGrid />
        </div>
      </section>

      <section className="tinted" id="consent">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Consent-gated games</span><h2>Games behind a school switch</h2><p>Combat, collect-and-take, and deduction games are behind a two-layer gate: the school turns on the category, then each student needs a yes: from a parent, or from the student once they are old enough at that school.</p></div>
          <div className="cards">{CONSENT_GAMES.map((g) => (
            <div key={g.name} className="card">
              <span className="pill pill-sm">{g.cat}</span>
              <h3>{g.name}</h3>
              <p>{g.text}</p>
              <GradeChip game={g.mode} />
            </div>
          ))}</div>
          <div style={{ marginTop: 32 }}>
            <div className="sec-head"><h3>How consent works</h3></div>
            <ol className="steps-list">
              <li><strong>School enables the category</strong> — a school admin turns on Combat, Take, Deduction, Prize packs or Student profiles in the school settings. Off by default.</li>
              <li><strong>Each student needs a yes</strong> — the school asks for a parent&apos;s permission in its usual way, and a teacher or school admin records it for each student. From a grade the school chooses, students can say yes themselves on their home page.</li>
              <li><strong>No one is left out</strong> — a student without consent still plays the same questions for the same points, with the ordinary quiz look on their own device. The class is not told.</li>
              <li><strong>Can be withdrawn any time</strong> — a student takes their yes back on their home page, or a parent asks the school and a teacher or school admin removes it. It applies from the student&apos;s next game.</li>
            </ol>
          </div>
        </div>
      </section>

      <section id="rewards">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Rewards and profiles</span><h2>Free, earned by playing</h2><p>Always free and cosmetic only. A school switches each one on, and each student needs a yes on file.</p></div>
          <div className="cards">{FEATURE_HELP.map((f) => (
            <div key={f.category} className="card">
              <h3>{f.title}</h3>
              <p>{f.summary}</p>
              <ul>{f.points.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          ))}</div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">On the roadmap</span><h2>Coming soon</h2></div>
          <div className="cards">{GAME_ROADMAP.map((item) => (
            <div key={item.title} className="card"><h3>{item.title}</h3><p>{item.text}</p></div>
          ))}</div>
          <p style={{ marginTop: 20 }}><Link href="/roadmap" className="btn btn-light">See the full roadmap →</Link></p>
        </div>
      </section>

      <div className="room full">
        <LookScene at="room" />
        <div className="wrap">
          <h1>Start a game <em>now</em></h1>
          <p className="lead">Every mode is free. Sign up, pick a quiz, and host in a minute.</p>
          <div className="cta"><Link className="btn btn-gold btn-big" href="/sign-up/teacher">Sign up free</Link></div>
          <Podium />
        </div>
      </div>
    </>
  );
}
