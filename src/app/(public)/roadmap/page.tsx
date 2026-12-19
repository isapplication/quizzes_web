import Link from "next/link";
import type { Metadata } from "next";
import { LOCALES } from "@/lib/i18n";
import { ARCADE_GAMES } from "@/lib/arcade";

/**
 * What is not built yet.
 *
 * Everything on this page must be genuinely unbuilt. An earlier version listed seventeen things that
 * already ship — graphing, audio and video answers, the discussion board, multi-part questions, reading
 * passages, spaced repetition, learn paths, flashcards, mastery views, per-student reports, power-ups,
 * mini-games, XP and levels, the class world, paper mode and the Arabic interface — which undersells the
 * product to the schools reading it. Before adding an item, check src/lib for a module that already does
 * it; if one exists, the item belongs on /features, not here.
 */

export const metadata: Metadata = {
  title: "Roadmap",
  description: "What IS Quiz is building next: question types, game features, school tools and longer-term plans, in the order we expect to reach them.",
};

type Item = { title: string; text: string };

/** Teacher asks: the gaps teachers run into that nothing in the product covers yet. */
const TIER_2: Item[] = [
  {
    title: "Match grid",
    text: "A matrix where students match rows to columns in one go. Categorise handles sorting into groups today, but not a full grid.",
  },
  {
    title: "Interactive video",
    text: "Questions inside a video that pauses at each checkpoint. A slide can carry a video today, but it plays straight through.",
  },
  {
    title: "A quiz library shared across the school",
    text: "Teachers publish quizzes to their colleagues and search them by grade, subject and standard. Today the ready library is the same for every school.",
  },
  {
    title: "Grade sync with Google Classroom and Canvas",
    text: "Scores pushed straight into those gradebooks. Results already reach an LMS through LTI 1.3 and the outbox; these two need their own connection.",
  },
];

/** Game engine: more of what already works, rather than new machinery. */
const TIER_3: Item[] = [
  {
    title: "Holiday and end-of-term events",
    text: "Challenges timed to the school calendar, with their own rewards. The monthly challenge and its picture themes are built; tying them to dates is not.",
  },
  {
    title: "More arcade games",
    text: `Tower defence, a runner, a puzzle. ${ARCADE_GAMES.length} themes run on the Arcade engine today: Oasis, Pearl dive and Caravan.`,
  },
  {
    title: "More to build together",
    text: "New goals for Build Together beyond the skyline, vault, climb, market and tower a class can already choose.",
  },
];

/** The world: reaching schools the product cannot serve yet. */
const TIER_4: Item[] = [
  {
    title: "More interface languages",
    text: `French, Urdu, Portuguese and more. ${LOCALES.length} ship today — ${LOCALES.map((l) => l.name).join(", ")} — with right-to-left already handled.`,
  },
  {
    title: "Desktop and mobile apps",
    text: "Native apps for iOS, Android and desktop: faster loading, push notifications and play that survives a dropped connection.",
  },
  {
    title: "SCORM and xAPI export",
    text: "Package a quiz for an LMS that takes SCORM or xAPI, for schools whose platform speaks neither LTI nor our API.",
  },
  {
    title: "District-level admin",
    text: "One dashboard across several schools, with shared content, district-wide reports and policies set once.",
  },
  {
    title: "A public content marketplace",
    text: "Teachers share and find quizzes across schools, with ratings, reviews and standards alignment.",
  },
];

function CardGrid({ items }: { items: Item[] }) {
  return (
    <div className="cards">{items.map((item) => (
      <div key={item.title} className="card"><span className="pill pill-sm">Not built yet</span><h3>{item.title}</h3><p>{item.text}</p></div>
    ))}</div>
  );
}

export default function Roadmap() {
  return (
    <>
      <div className="room full">
        <div className="wrap">
          <p className="kicker"><i />Roadmap</p>
          <h1>What&apos;s <em>coming next</em></h1>
          <p className="lead">
            The things IS Quiz does not do yet, in the order we expect to reach them. Tell us which of them
            your school needs and we will move it up.
          </p>
          <p className="fine">
            Everything already built is on the <Link href="/features">features page</Link> — and all of it is free.
          </p>
        </div>
      </div>

      <section>
        <div className="wrap">
          <div className="sec-head">
            <span className="eyebrow">Teacher asks</span>
            <h2>The gaps teachers run into</h2>
            <p>Four things teachers ask for that nothing in the product covers yet.</p>
          </div>
          <CardGrid items={TIER_2} />
        </div>
      </section>

      <section className="tinted">
        <div className="wrap">
          <div className="sec-head">
            <span className="eyebrow">Game engine</span>
            <h2>More of what already works</h2>
            <p>The engine behind the arcade, the class challenge and Build Together is built; these add to it.</p>
          </div>
          <CardGrid items={TIER_3} />
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="sec-head">
            <span className="eyebrow">The world</span>
            <h2>Reaching every classroom</h2>
            <p>Longer-term work that brings IS Quiz to schools and languages it cannot serve today.</p>
          </div>
          <CardGrid items={TIER_4} />
        </div>
      </section>

      <section className="tinted">
        <div className="wrap" style={{ textAlign: "center", maxWidth: 640 }}>
          <span className="eyebrow">Your voice</span>
          <h2>What should we build next?</h2>
          <p className="lead">This roadmap is shaped by teachers and school admins. Tell us what matters most to your classroom.</p>
          <div style={{ marginTop: 24 }}><Link className="btn btn-primary btn-big" href="/help">Tell us what you need</Link></div>
        </div>
      </section>

      <div className="room full">
        <div className="wrap">
          <h1>Start using IS Quiz <em>today</em></h1>
          <p className="lead">Everything built so far is free. No paid tier, no feature gates, no ads.</p>
          <div className="cta"><Link className="btn btn-gold btn-big" href="/sign-up/teacher">Sign up free</Link><Link className="btn btn-ghost btn-big" href="/features">See what&apos;s built</Link></div>
        </div>
      </div>
    </>
  );
}
