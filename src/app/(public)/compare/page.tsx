import { LookScene } from "@/components/theme/LookScene";
import { Podium } from "@/components/ui/Toys";
import Link from "next/link";
import type { Metadata } from "next";
import { GAME_MODE_COUNT, QUESTION_TYPE_NAMES } from "@/lib/siteFeatures";

export const metadata: Metadata = {
  title: "Compare",
  description: "IS Quiz vs Kahoot vs Blooket vs Wayground: a side-by-side comparison of question types, game modes, school features, AI, accessibility and pricing.",
};

type Row = { feature: string; us: string; kahoot: string; blooket: string; wayground: string };
type Section = { title: string; rows: Row[] };

const SECTIONS: Section[] = [
  {
    title: "Question types",
    rows: [
      { feature: "Multiple choice", us: "Yes", kahoot: "Yes", blooket: "Yes", wayground: "Yes" },
      { feature: "True / false", us: "Yes", kahoot: "Yes", blooket: "Yes", wayground: "Yes" },
      { feature: "Multi-select", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "Yes" },
      { feature: "Type answer", us: "Yes", kahoot: "Yes", blooket: "Yes", wayground: "Yes" },
      { feature: "Puzzle / sort order", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "Yes" },
      { feature: "Slider", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "No" },
      { feature: "Match pairs", us: "Yes", kahoot: "No", blooket: "No", wayground: "Yes" },
      { feature: "Categorise", us: "Yes", kahoot: "No", blooket: "No", wayground: "Yes" },
      { feature: "Hotspot", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "Yes" },
      { feature: "Poll / survey", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "Yes" },
      { feature: "Word cloud", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "Yes" },
      { feature: "Brainstorm", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "No" },
      { feature: "Equations (LaTeX)", us: "Yes", kahoot: "Yes", blooket: "Paid", wayground: "Yes" },
      { feature: "Fill in the blanks", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "Yes" },
      { feature: "Drag and drop", us: "Yes", kahoot: "No", blooket: "No", wayground: "Yes" },
      { feature: "Hot text", us: "Yes", kahoot: "No", blooket: "No", wayground: "No" },
      { feature: "Total", us: String(QUESTION_TYPE_NAMES.length), kahoot: "13", blooket: "3", wayground: "12" },
    ],
  },
  {
    title: "Game modes",
    rows: [
      { feature: "Classic (speed + accuracy)", us: "Yes", kahoot: "Yes", blooket: "Yes", wayground: "Yes" },
      { feature: "Team mode", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "No" },
      { feature: "Accuracy (untimed)", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "Yes" },
      { feature: "Lecture / present", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "Yes" },
      { feature: "Unplugged (no devices)", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "No" },
      { feature: "Combat games", us: "3", kahoot: "No", blooket: "2", wayground: "1" },
      { feature: "Collect-and-take games", us: "3", kahoot: "No", blooket: "3+", wayground: "No" },
      { feature: "Collaborative build", us: "Yes", kahoot: "5", blooket: "No", wayground: "No" },
      { feature: "Solo arcade", us: "Yes", kahoot: "No", blooket: "26", wayground: "No" },
      { feature: "Consent gate", us: "Yes", kahoot: "No", blooket: "No", wayground: "No" },
    ],
  },
  {
    title: "School & admin",
    rows: [
      { feature: "SSO", us: "Yes", kahoot: "Paid", blooket: "No", wayground: "Paid" },
      { feature: "OneRoster / CSV roster", us: "Yes", kahoot: "Paid", blooket: "No", wayground: "Paid" },
      { feature: "LTI 1.3 (deep link + grades)", us: "Full", kahoot: "Paid", blooket: "No", wayground: "Paid" },
      { feature: "School branding", us: "Yes", kahoot: "Paid", blooket: "No", wayground: "Paid" },
      { feature: "Grade-adapted design (K–12)", us: "4 looks", kahoot: "No", blooket: "No", wayground: "No" },
    ],
  },
  {
    title: "AI",
    rows: [
      { feature: "Draft from topic / text / PDF", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "Yes" },
      { feature: "Scan handwritten notes", us: "Yes", kahoot: "App", blooket: "No", wayground: "No" },
      { feature: "AI class summary", us: "Yes", kahoot: "No", blooket: "No", wayground: "No" },
      { feature: "Bring your own API key", us: "Yes", kahoot: "No", blooket: "No", wayground: "No" },
    ],
  },
  {
    title: "Accessibility",
    rows: [
      { feature: "Read-aloud", us: "Yes", kahoot: "Yes", blooket: "No", wayground: "Yes" },
      { feature: "Shapes (colour never the only cue)", us: "Yes", kahoot: "No", blooket: "No", wayground: "No" },
      { feature: "Reduced motion", us: "Yes", kahoot: "No", blooket: "No", wayground: "No" },
      { feature: "Forced-colors mode", us: "Yes", kahoot: "No", blooket: "No", wayground: "No" },
    ],
  },
  {
    title: "Pricing",
    rows: [
      { feature: "Free plan", us: "Everything", kahoot: "Limited", blooket: "Limited", wayground: "Limited" },
      { feature: "School features free", us: "Yes", kahoot: "$6–9/teacher/mo", blooket: "No school plan", wayground: "Quote" },
      { feature: "Loot boxes / gambling", us: "None", kahoot: "None", blooket: "Yes (Blooks)", wayground: "None" },
    ],
  },
];

/** Where others are ahead. {@code planned}: it is on our roadmap page too, so the card may say so. */
const THEY_LEAD: { title: string; text: string; planned: boolean }[] = [
  { title: "Game mode count", text: "Blooket has 26 modes, Kahoot 17. We have " + GAME_MODE_COUNT + " and are building more.", planned: true },
  { title: "Avatar collections", text: "Blooket and Gimkit have deep avatar economies. Ours is small on purpose: XP, levels and cosmetic items from free prize packs.", planned: false },
  { title: "Desktop and mobile apps", text: "Kahoot and Wayground have native apps. We are web-only today.", planned: true },
  { title: "Interface languages", text: "Kahoot has 55+ languages. We are in English only today.", planned: true },
  { title: "Seasonal events", text: "Blooket and Kahoot run seasonal events. We have seasonal looks today, and plan events timed to the school calendar.", planned: true },
];

function cls(val: string) {
  if (val === "No" || val.startsWith("No ")) return "cmp-no";
  if (val === "Yes" || val === "Full" || val === "Everything" || val === "None") return "cmp-yes";
  if (val === "Paid" || val === "Limited" || val.includes("/")) return "cmp-part";
  return "";
}

export default function Compare() {
  return (
    <>
      <div className="room full">
        <LookScene at="room" />
        <div className="wrap">
          <p className="kicker"><i />Compare</p>
          <h1>IS Quiz vs <em>the rest</em></h1>
          <p className="lead">An honest, side-by-side comparison with Kahoot, Blooket and Wayground. Where we lead, where they lead, and what is coming.</p>
          <Podium />
        </div>
      </div>

      <section>
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">At a glance</span><h2>Where IS Quiz leads</h2></div>
          <div className="cards">
            <div className="card"><h3>{QUESTION_TYPE_NAMES.length} question types</h3><p>More than Kahoot (13), far more than Blooket (3).</p></div>
            <div className="card"><h3>Free for schools</h3><p>Every feature free. Kahoot charges $3–9/month per teacher. Blooket charges $5/month.</p></div>
            <div className="card"><h3>Full LTI 1.3 Advantage</h3><p>Deep linking, grade passback, roster sync. Kahoot and Wayground charge extra.</p></div>
            <div className="card"><h3>Consent-gated games</h3><p>Combat games behind a school switch + per-student consent. No other platform does this.</p></div>
            <div className="card"><h3>Grade-adapted design</h3><p>Four distinct looks for K–2, 3–5, 6–8, 9–12. Competitors use one look for all ages.</p></div>
            <div className="card"><h3>Shapes, not just colours</h3><p>Every answer has a unique shape. Colour-blind students play fair. No competitor does this.</p></div>
          </div>
        </div>
      </section>

      <section className="tinted">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Feature by feature</span><h2>The full comparison</h2></div>
          <div style={{ overflowX: "auto" }}>
            <table className="cmp-table">
              <thead><tr><th>Feature</th><th className="cmp-us">IS Quiz</th><th>Kahoot</th><th>Blooket</th><th>Wayground</th></tr></thead>
              {SECTIONS.map((s) => (
                <tbody key={s.title}>
                  <tr className="cmp-cat"><td colSpan={5}>{s.title}</td></tr>
                  {s.rows.map((r) => (
                    <tr key={r.feature}>
                      <td>{r.feature}</td>
                      <td className={"cmp-us " + cls(r.us)}>{r.us}</td>
                      <td className={cls(r.kahoot)}>{r.kahoot}</td>
                      <td className={cls(r.blooket)}>{r.blooket}</td>
                      <td className={cls(r.wayground)}>{r.wayground}</td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Honest look</span><h2>Where competitors lead today</h2><p>We believe in transparency. Here is where others are ahead — and what is on our roadmap.</p></div>
          <div className="cards">{THEY_LEAD.map((t) => (
            <div key={t.title} className="card"><h3>{t.title}</h3><p>{t.text}</p>{t.planned && <span className="pill pill-sm">On the roadmap</span>}</div>
          ))}</div>
          <p style={{ textAlign: "center", marginTop: 32 }}><Link href="/roadmap" className="btn btn-light">See the full roadmap →</Link></p>
        </div>
      </section>

      <div className="room full">
        <LookScene at="room" />
        <div className="wrap">
          <h1>Try IS Quiz <em>free</em></h1>
          <p className="lead">Every feature, every game mode, every integration — free for every teacher and student.</p>
          <div className="cta"><Link className="btn btn-gold btn-big" href="/sign-up/teacher">Sign up free</Link></div>
          <Podium />
        </div>
      </div>
    </>
  );
}
