import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Roadmap",
  description: "What IS Quiz is building next: question types, game features, school tools, and long-term plans, organised by priority.",
};

type Item = { title: string; text: string };

const TIER_2_QTYPES: Item[] = [
  { title: "Graphing", text: "Plot points or lines on a grid. Required for maths and science assessments." },
  { title: "Audio response", text: "Students record a spoken answer. Needed for language classes and oral assessments." },
  { title: "Video response", text: "Students record a video answer. Used for presentations and speaking practice." },
  { title: "Discussion board", text: "Threaded discussion on a question. Useful for deeper classroom dialogue." },
  { title: "Multi-part questions", text: "A single question with sub-parts (a, b, c). Common in formal assessments." },
  { title: "Match grid", text: "A matrix where students match rows to columns. Used for classification tasks." },
];

const TIER_2_CONTENT: Item[] = [
  { title: "Spaced repetition", text: "Automatic review schedule. Questions the student got wrong come back at increasing intervals." },
  { title: "Courses / learning paths", text: "Group quizzes into a sequence. Students complete them in order, with prerequisites." },
  { title: "Reading passages", text: "Attach a passage to a group of questions. The passage stays on screen while the student answers." },
  { title: "Interactive video", text: "Embed questions inside a video. The video pauses at checkpoints for students to answer." },
  { title: "Flashcards", text: "Flip-card study mode. Students review terms and definitions before a quiz." },
  { title: "Study / mastery mode", text: "Self-paced practice that adapts difficulty. Questions get harder as the student improves." },
];

const TIER_2_REPORTS: Item[] = [
  { title: "Student reports", text: "Per-student view: strengths, gaps, improvement over time. For parent conferences." },
  { title: "Google Classroom / Canvas grade sync", text: "Push scores directly to Google Classroom or Canvas gradebook." },
  { title: "Shared quiz library", text: "Teachers share quizzes within a school or district. Search by grade, subject, standard." },
];

const TIER_3: Item[] = [
  { title: "Power-ups", text: "Earned abilities like extra time, 50/50, freeze opponent, shield. Used in live games to add strategy." },
  { title: "Mini-games", text: "Short bonus rounds between questions: quick-tap, memory match, word scramble." },
  { title: "Seasonal events", text: "Time-limited game themes tied to holidays and school events. Special rewards and leaderboards." },
  { title: "XP, levels and badges", text: "Persistent progress: students earn XP from games, level up, and unlock cosmetic rewards." },
  { title: "Class world", text: "A shared space that grows as the class plays. The class builds it together." },
  { title: "Paper Mode", text: "Generate a printable quiz with answer sheet. For schools with limited devices." },
  { title: "More arcade games", text: "New solo game themes for the Arcade engine: tower defence, runner, puzzle." },
  { title: "More collaboration themes", text: "New themes for Build Together: space station, garden, aquarium." },
];

const TIER_4: Item[] = [
  { title: "Arabic interface", text: "Full right-to-left Arabic interface. A planned differentiator for Gulf schools." },
  { title: "More interface languages", text: "Hindi, Spanish, French, and more. Starting with the most-requested." },
  { title: "Desktop and mobile apps", text: "Native apps for iOS, Android, and desktop. Faster loading, push notifications, offline play." },
  { title: "SCORM / xAPI export", text: "Package quizzes for LMS platforms that use SCORM or xAPI." },
  { title: "District-level admin", text: "Multi-school dashboards, shared content libraries, district-wide reports and policies." },
  { title: "Public content marketplace", text: "Teachers share and discover quizzes across schools. Ratings, reviews, and standards alignment." },
];

function CardGrid({ items }: { items: Item[] }) {
  return (
    <div className="cards">{items.map((item) => (
      <div key={item.title} className="card"><span className="pill pill-sm">Coming soon</span><h3>{item.title}</h3><p>{item.text}</p></div>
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
          <p className="lead">Everything we plan to build, organised by priority. Use this list to tell us what matters most to your school.</p>
        </div>
      </div>

      <section>
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Tier 2 — Teacher asks</span><h2>High-impact features teachers ask for</h2><p>These are the most-requested features from teachers. They close the biggest gaps with Kahoot and Wayground.</p></div>

          <h3 style={{ marginTop: 24 }}>Question types</h3>
          <CardGrid items={TIER_2_QTYPES} />

          <h3 style={{ marginTop: 32 }}>Content and assignments</h3>
          <CardGrid items={TIER_2_CONTENT} />

          <h3 style={{ marginTop: 32 }}>Reports and admin</h3>
          <CardGrid items={TIER_2_REPORTS} />
        </div>
      </section>

      <section className="tinted">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Tier 3 — Game engine</span><h2>Making the game engine deeper</h2><p>These features make IS Quiz more engaging for students and give teachers more tools to motivate.</p></div>
          <CardGrid items={TIER_3} />
        </div>
      </section>

      <section>
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Tier 4 — The world</span><h2>Reaching every classroom</h2><p>Longer-term projects that bring IS Quiz to more schools and more languages.</p></div>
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
