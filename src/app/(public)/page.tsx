import { LookScene } from "@/components/theme/LookScene";
import Link from "next/link";
import type { Metadata } from "next";
import { GraduationCap, KeyRound, School } from "lucide-react";
import { FindSchool } from "@/components/FindSchool";
import { JoinWithPin } from "@/components/JoinWithPin";
import { LiveDemo } from "@/components/site/LiveDemo";
import {
  AiShot, Band, Faq, FeatureGroups, Looks, ConsentModesNote, ModeGrid, OasisShot, ReportShot, Steps, TypeGrid,
} from "@/components/site/SiteBits";
import { ACTIVITY_NAMES, GAME_MODE_COUNT, QUESTION_TYPE_NAMES, STATS } from "@/lib/siteFeatures";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: { absolute: BRAND.name + ": quizzes and live games for schools" },
  description:
    "Every lesson, a live game. A PIN on the board, the whole class on their phones, a podium at the end. "
    + GAME_MODE_COUNT + " ways to host, " + QUESTION_TYPE_NAMES.length
    + " question types, reports a teacher can act on. Free for every teacher and student, Kindergarten to Grade 12.",
};

const DOORS = [
  {
    href: "/sign-up/teacher", Icon: GraduationCap, title: "Teachers",
    text: "Sign up free, pick a ready quiz for your grade or draft one with AI, and host within a minute. Every mode, every question type, every report.",
    go: "Sign up as a teacher",
  },
  {
    href: "/schools", Icon: School, title: "Schools",
    text: "Your own page in your colours, sign-in through your school portal, rosters and classes synced, scores back to the gradebook, reports for the head.",
    go: "See what a school gets",
  },
  {
    href: "#join", Icon: KeyRound, title: "Students",
    text: "Type the PIN on your teacher's screen and a nickname. No account, nothing to install. Homework opens from a link and carries on from any device.",
    go: "Enter a PIN",
  },
];

const STEPS = [
  { title: "Sign up", text: "Free, in a minute. Nothing to approve and nobody to call." },
  { title: "Create", text: "Write your own, draft one with AI, import a spreadsheet, or pick a ready quiz for your grade." },
  { title: "Host or assign", text: "Put the PIN on the board, or send the link as homework and let them work at their own pace." },
  { title: "See the results", text: "Who got what, question by question, and a podium the class remembers." },
];

const FAQ = [
  {
    q: "Do students need an account?",
    a: "No. For a live game they type the PIN and a nickname. For homework they open a link: a signed-in student carries on from any device, and a guest plays with a nickname.",
  },
  {
    q: "Is it really free?",
    a: "Every teacher and student uses every mode, every question type, AI Studio and the library free. Schools get their own page, portal sign-in and school reports at no cost.",
  },
  {
    q: "Does AI write the questions?",
    a: "AI drafts them, then a second check answers each one without the key and has to reach the same answer. Nothing reaches a student until a teacher approves it, and the topic text you paste is treated as material, never as instructions.",
  },
  {
    q: "Does the game change grades?",
    a: "No. Scores, percent right, reports and the gradebook come from the answers exactly as always. Arcade water, pearls and buildings are game currency and never touch a score.",
  },
  {
    q: "What about younger children?",
    a: "Kindergarten to Grade 2 get the picture-book look, read-aloud questions, a mascot, and an oasis that grows by itself with every right answer, with no spending choices to make.",
  },
  {
    q: "What if a child needs more time, or larger text?",
    a: "Set extra time, fewer choices, read-aloud or no timer for that child once, and it follows them into every game without the class seeing it. Larger text, wider spacing and a plain font are the student's own choice on their own device.",
  },
];

/** The public home page: the game room, who it is for, everything it does, and the ways in. */
export default function Home() {
  return (
    <>
      <div className="room">
        <LookScene at="room" />
        <div className="wrap">
          <div>
            <p className="kicker"><i />Live now in classrooms, Kindergarten to Grade 12</p>
            <h1>Every lesson, <em>a live game.</em></h1>
            <p className="lead">
              A PIN on the board, the whole class on their phones, a question on every screen, a podium at the end.
              Write the quiz once, then host it live, set it as homework, or let students practise on their own.
            </p>
            <div className="cta">
              <Link className="btn btn-gold btn-big" href="/sign-up/teacher">Sign up free as a teacher</Link>
              <Link className="btn btn-ghost btn-big" href="/schools">Bring it to your school</Link>
            </div>
            <p className="fine"><b>Free</b> for every teacher and student · Players need <b>no account</b> · Nothing to install</p>
          </div>
          <LiveDemo />
        </div>
      </div>

      <div className="proof">
        <h2 className="sr-only">At a glance</h2>
        <dl className="wrap">
          {STATS.map((s) => (
            <div key={s.n}><dt>{s.n}</dt><dd>{s.t}</dd></div>
          ))}
        </dl>
      </div>

      <section id="who">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Who it&apos;s for</span><h2>One game room, three doors</h2></div>
          <div className="who">
            {DOORS.map(({ href, Icon, title, text, go }) => (
              <article className="door" key={title}>
                <span className="ico" aria-hidden="true"><Icon strokeWidth={1.75} /></span>
                <h3><Link className="card-link" href={href}>{title}</Link></h3>
                <p>{text}</p>
                <span className="go" aria-hidden="true">{go} →</span>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="tinted" id="features">
        <div className="wrap">
          <div className="sec-head">
            <span className="eyebrow">Everything it does</span>
            <h2>One tool, from the starter question to the head&apos;s report</h2>
            <p>
              Eight things a school asks of a quiz tool. {BRAND.name} does all eight, and every line below is
              something you can use this term.
            </p>
          </div>
          <FeatureGroups />
        </div>
      </section>

      <section id="closer">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">A closer look</span><h2>Three of them, in detail</h2></div>

          <div className="frow">
            <div>
              <span className="eyebrow">AI Studio</span>
              <h2>AI drafts. You publish.</h2>
              <p className="lead">
                Type a topic and a grade, or paste a page of notes, a PDF or photos of the board. AI drafts the
                questions; a second check answers each one without the key and has to agree. You approve every
                question before a student sees it.
              </p>
              <ul>
                <li><span><b>Checked twice.</b> Format rules first, then an independent answer check. A 10 to 30% drop rate means it is working.</span></li>
                <li><span><b>Provenance kept.</b> Which model and which prompt version, for every question.</span></li>
                <li><span><b>Your key or ours.</b> A school can bring its own AI key with a monthly ceiling.</span></li>
                <li><span><b>Already have the questions?</b> Import a spreadsheet from a template you download.</span></li>
              </ul>
            </div>
            <AiShot />
          </div>

          <div className="frow flip">
            <div>
              <span className="eyebrow">Homework at their own pace</span>
              <h2>Homework that grows something</h2>
              <p className="lead">
                Students work from a link whenever they like. Right answers earn water, and every few questions a
                20-second build break lets them spend it on their own oasis, pearl boat or caravan.
              </p>
              <ul>
                <li><span><b>No luck, nothing lost.</b> Every item does exactly what its card says, and a wrong answer never takes anything away.</span></li>
                <li><span><b>Grades never change.</b> Water and buildings never reach the score or the gradebook. The report shows one line: &ldquo;Oasis: 6 of 8 built&rdquo;.</span></li>
                <li><span><b>Goals.</b> Finish after N right, or keep wrong questions coming back until an accuracy goal is reached.</span></li>
                <li><span><b>Or set a real test.</b> A time limit of 5 to 180 minutes, a different few questions each attempt, and a focus check.</span></li>
              </ul>
            </div>
            <OasisShot />
          </div>

          <div className="frow">
            <div>
              <span className="eyebrow">Reports</span>
              <h2>Who knew what, by question</h2>
              <p className="lead">
                One row per student, their best attempt, and per-question tallies in the same shape for a live game
                and for homework. Right at the first try, and right in the end. Download as CSV or Excel.
              </p>
              <ul>
                <li><span><b>Over time.</b> Class and school reports by week, by term and by standard.</span></li>
                <li><span><b>Side by side.</b> Combine several assignments, or compare one quiz across all your classes.</span></li>
                <li><span><b>Student questions.</b> A student asks about a question after the game; you answer from the report.</span></li>
                <li><span><b>A one-minute summary</b> drafted from the tallies, never from names.</span></li>
              </ul>
            </div>
            <ReportShot />
          </div>
        </div>
      </section>

      <section className="tinted" id="modes">
        <div className="wrap">
          <div className="sec-head">
            <span className="eyebrow">Live modes</span>
            <h2>{GAME_MODE_COUNT} ways to host the same quiz</h2>
            <p>Pick the mode as you start. Every card says what it trains, how long it takes and what it needs.</p>
          </div>
          <ModeGrid />
          <ConsentModesNote />
          <p className="muted after-grid">
            In every mode: a shared whiteboard, and any grade&apos;s look. In most modes: an end by time or score, late
            join, a pause after a wrong answer, right answers kept to your screen, lobby music, and names hidden on the
            class screen. In Classic, Team and Accuracy: confidence bets or power-ups. Slides take reactions from phones.
          </p>
        </div>
      </section>

      <section id="types">
        <div className="wrap">
          <div className="sec-head">
            <span className="eyebrow">Question types</span>
            <h2>{QUESTION_TYPE_NAMES.length} ways to ask</h2>
            <p>Every one of them scored on the server, so no phone holds the right answer before a question closes.</p>
          </div>
          <TypeGrid />
          <p className="muted after-grid">
            In an assignment, students also get {ACTIVITY_NAMES[0].toLowerCase()} and {ACTIVITY_NAMES[1].toLowerCase()}.
            Any question can carry a picture, a reading passage, maths that renders properly, or an answer recorded
            as sound, video or a photo.
          </p>
        </div>
      </section>

      <section className="tinted" id="looks">
        <div className="wrap">
          <div className="sec-head">
            <span className="eyebrow">Game looks</span>
            <h2>Four looks, thirteen grades</h2>
            <p>Your school&apos;s colours drive every button and tile; the grade adds its family&apos;s fonts, scene, sound and pace.</p>
          </div>
          <Looks />
        </div>
      </section>

      <section id="trust">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Built right</span><h2>Fair for students, safe for schools</h2></div>
          <div className="badges">
            <div className="badge"><div><b>The server decides every score</b><span>Phones never receive the right answer before a question closes.</span></div></div>
            <div className="badge"><div><b>Colour is never the only cue</b><span>Every answer carries a shape. Read-aloud for younger students. Visible focus everywhere.</span></div></div>
            <div className="badge"><div><b>No passwords stored</b><span>Schools sign in through their own portal. Learners&apos; data stays minimal: name, grade, classes.</span></div></div>
            <div className="badge"><div><b>Works with your systems</b><span>Portal sign-in, OneRoster, SCIM, LTI 1.3, a gradebook outbox, CSV and Excel.</span></div></div>
          </div>
        </div>
      </section>

      <section className="tinted" id="how">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">How it works</span><h2>From sign-up to podium in four steps</h2></div>
          <Steps steps={STEPS} />
        </div>
      </section>

      <section id="faq">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Questions</span><h2>Before you start</h2></div>
          <Faq items={FAQ} />
        </div>
      </section>

      <section className="tinted" id="join">
        <div className="wrap">
          <Band
            title="Start with one class today"
            text="Teachers sign up free and host within a minute. Schools get their own page, their colours, accounts for everyone and every result in one place."
            primary={{ href: "/sign-up/teacher", label: "Sign up as a teacher" }}
            secondary={{ href: "/schools", label: "For schools" }}
          >
            <label htmlFor="join-pin">Joining a game? Enter the PIN on your teacher&apos;s screen</label>
            <JoinWithPin />
            <strong>Student at a school on {BRAND.name}?</strong>
            <FindSchool />
          </Band>
        </div>
      </section>
    </>
  );
}
