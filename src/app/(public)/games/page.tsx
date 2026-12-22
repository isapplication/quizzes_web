import Link from "next/link";
import type { Metadata } from "next";
import { ModeGrid } from "@/components/site/SiteBits";
import { LIVE_MODES } from "@/lib/siteFeatures";
import { FEATURE_HELP } from "@/lib/howToPlay";

export const metadata: Metadata = {
  title: "Games",
  description: LIVE_MODES.length + " live game modes for every classroom. Classic speed rounds, team play, accuracy tests, collaborative building, and consent-gated games for older students.",
};

const CONSENT_GAMES = [
  { name: "Monster Brawl", cat: "COMBAT", text: "Each right answer charges an attack. Pick a rival to strike. Last monster standing wins." },
  { name: "Laser Tag", cat: "COMBAT", text: "Charge a laser with correct answers and aim at opponents. Shields regenerate over time." },
  { name: "Strike & Shield", cat: "COMBAT", text: "Two teams. Right answers build your wall or strike theirs. The team with blocks left wins." },
  { name: "Chest Quest", cat: "TAKE", text: "Find and collect chests on the board. Right answers let you grab — or steal from a rival." },
  { name: "Code Breaker", cat: "TAKE", text: "Crack a code with correct answers. Race others to the vault, or steal their progress." },
  { name: "Gem Rush", cat: "TAKE", text: "Mine gems with right answers. Guard your stash or raid someone else's." },
  { name: "Fossil Hunt", cat: "DEDUCTION", text: "Dig for fossils. Right answers reveal clues. Deduce which grid cell hides the prize." },
  { name: "Trust No One", cat: "DEDUCTION", text: "Play in a small crew under an alias. Share hints, then vote on which alias holds the Decoy card. A vote names an alias, never a classmate." },
];

const COMING_SOON = [
  "Power-ups (extra time, 50/50, freeze, shield)",
  "Mini-games between questions",
  "Seasonal events and limited-time themes",
  "XP, levels and cosmetic rewards",
  "More collaboration themes (space station, garden, aquarium)",
  "More arcade solo games",
];

export default function Games() {
  return (
    <>
      <div className="room">
        <div className="wrap">
          <div>
            <p className="kicker"><i />Games</p>
            <h1>{LIVE_MODES.length} ways to <em>play and learn</em></h1>
            <p className="lead">Classic speed rounds, collaborative building, team relay, solo arcade, and consent-gated games for schools that want them. Every mode scores on the server, and every result lands in the report.</p>
            <div className="cta"><Link className="btn btn-gold btn-big" href="/sign-up/teacher">Sign up free</Link><Link className="btn btn-ghost btn-big" href="#consent">How consent works</Link></div>
          </div>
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
          <div className="sec-head"><span className="eyebrow">Consent-gated games</span><h2>Games behind a school switch</h2><p>Combat, take-from-others, and social-deduction games are behind a two-layer gate: the school turns on the category, then each student needs a yes: from a parent, or from the student once they are old enough at that school.</p></div>
          <div className="cards">{CONSENT_GAMES.map((g) => (
            <div key={g.name} className="card">
              <span className="pill pill-sm">{g.cat}</span>
              <h3>{g.name}</h3>
              <p>{g.text}</p>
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
          <div className="cards">{COMING_SOON.map((item) => (
            <div key={item} className="card"><p>{item}</p></div>
          ))}</div>
          <p style={{ marginTop: 20 }}><Link href="/roadmap" className="btn btn-outline">See the full roadmap →</Link></p>
        </div>
      </section>

      <div className="room full">
        <div className="wrap">
          <h1>Start a game <em>now</em></h1>
          <p className="lead">Every mode is free. Sign up, pick a quiz, and host in a minute.</p>
          <div className="cta"><Link className="btn btn-gold btn-big" href="/sign-up/teacher">Sign up free</Link></div>
        </div>
      </div>
    </>
  );
}
