import Link from "next/link";
import { GraduationCap, KeyRound, School } from "lucide-react";
import type { Metadata } from "next";
import { FindSchool } from "@/components/FindSchool";
import { JoinWithPin } from "@/components/JoinWithPin";
import { LiveDemo } from "@/components/site/LiveDemo";
import { AiShot, Band, Faq, Looks, ModeGrid, OasisShot, ReportShot, Steps, TYPES, TypeChip } from "@/components/site/SiteBits";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: { absolute: BRAND.name + ": quizzes and live games for schools" },
  description: "Every lesson, a live game. A PIN on the board, the whole class on their phones, a podium at the end. Free for every teacher and student, Kindergarten to Grade 12.",
};

const STATS = [
  { n: "K–12", t: "Every grade, each with its own look and sound" },
  { n: "6", t: "Ways to play live, Classic to Build Together" },
  { n: "16", t: "Question types, every one scored on the server" },
  { n: "130+", t: "Ready quizzes across 53 courses, and growing" },
  { n: "1 min", t: "From sign-up to a PIN on the board" },
];

const STEPS = [
  { title: "Sign up", text: "Free, in a minute. No approval to wait for." },
  { title: "Create", text: "Write your own, draft one with AI, or pick a ready quiz for your grade." },
  { title: "Host or assign", text: "Put the PIN on the board, or send the link as homework." },
  { title: "See the results", text: "Who got what, per question, and a podium the class remembers." },
];

const FAQ = [
  { q: "Do students need an account?", a: "No. For a live game they type the PIN and a nickname. For homework they open a link; a signed-in student carries on from any device, a guest plays with a nickname." },
  { q: "Is it really free?", a: "Every teacher and student uses every mode, question type, AI Studio and the library free. Schools of International Schooling get their own page, portal sign-in and school reports at no cost." },
  { q: "Does AI write the questions?", a: "AI drafts them and a second check answers each one without the key. Nothing reaches a student until a teacher approves it. Topic text is treated as data, never as instructions." },
  { q: "Does the game change grades?", a: "No. Scores, percent right, reports and the gradebook come from the answers exactly as always. Oasis water and buildings are game currency only." },
  { q: "What about younger children?", a: "Kindergarten to Grade 2 get the picture-book look, read-aloud questions, a mascot, and an oasis that grows by itself with every right answer, with no spending choices." },
];

/** The public home page: the game room, who it is for, what is inside, and the ways in. */
export default function Home() {
  return (
    <>
      <div className="room">
        <div className="wrap">
          <div>
            <p className="kicker"><i />Live now in classrooms, Kindergarten to Grade 12</p>
            <h1>Every lesson, <em>a live game.</em></h1>
            <p className="lead">A PIN on the board, the whole class on their phones, a question on every screen, a podium at the end. Write the quiz once; host it live, assign it as homework, or let students practise.</p>
            <div className="cta">
              <Link className="btn btn-gold btn-big" href="/sign-up/teacher">Sign up free as a teacher</Link>
              <Link className="btn btn-ghost btn-big" href="/schools">Bring it to your school</Link>
            </div>
            <p className="fine"><b>Free</b> for every teacher and student · Players need <b>no account</b> · By International Schooling</p>
          </div>
          <LiveDemo />
        </div>
      </div>

      <div className="proof" aria-label="At a glance">
        <div className="wrap">{STATS.map((s) => <div key={s.n}><b>{s.n}</b><span>{s.t}</span></div>)}</div>
      </div>

      <section id="who">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Who it&apos;s for</span><h2>One game room, three doors</h2></div>
          <div className="who">
            <Link href="/sign-up/teacher"><span className="ico" style={{ background: "var(--pc)" }}><GraduationCap aria-hidden="true" /></span><h3>Teachers</h3><p>Sign up free, pick a ready quiz for your grade or draft one with AI, and host within a minute. Every mode, every question type, reports and downloads.</p><span className="go">Sign up as a teacher →</span></Link>
            <Link href="/schools"><span className="ico" style={{ background: "var(--tc)" }}><School aria-hidden="true" /></span><h3>Schools</h3><p>Your own page in your colours, sign-in through your school portal, rosters and classes synced, scores back to the gradebook, reports for the head.</p><span className="go">For schools →</span></Link>
            <Link href="#join"><span className="ico" style={{ background: "var(--sc)" }}><KeyRound aria-hidden="true" /></span><h3>Students</h3><p>Type the PIN on your teacher&apos;s screen and a nickname. No account, nothing to install. Homework opens from a link and carries on from any device.</p><span className="go">Enter a PIN →</span></Link>
          </div>
        </div>
      </section>

      <section className="tinted" id="features">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">What&apos;s inside</span><h2>Built for the room, not just the screen</h2><p>Questions ready in a minute, every grade&apos;s own look, and results a teacher can act on the same afternoon.</p></div>

          <div className="frow">
            <div>
              <span className="eyebrow">AI Studio</span>
              <h2>AI drafts. You publish.</h2>
              <p className="lead">Type a topic and a grade, or paste a page of notes. AI drafts the questions; a second check answers each one without the key and must agree. You approve every question before a student sees it.</p>
              <ul><li><span><b>Checked twice.</b> Format rules first, then an independent answer check. A 10 to 30% drop rate means it&apos;s working.</span></li><li><span><b>Provenance kept.</b> Which model and prompt version, for every question.</span></li><li><span><b>Your key or ours.</b> A school can bring its own AI key with a monthly ceiling.</span></li></ul>
            </div>
            <AiShot />
          </div>

          <div className="frow flip">
            <div>
              <span className="eyebrow">Homework with Oasis</span>
              <h2>Homework that grows something</h2>
              <p className="lead">Students work at their own pace from a link. Right answers earn water; every few questions a 20-second build break lets them spend it on their own oasis.</p>
              <ul><li><span><b>No luck, nothing lost.</b> Every item does exactly what its card says; wrong answers never take anything away.</span></li><li><span><b>Grades never change.</b> Water and buildings never reach the score or the gradebook. The report shows one line: &ldquo;Oasis: 6 of 8 built&rdquo;.</span></li><li><span><b>Goals.</b> Finish after N right, or keep wrong questions coming back until an accuracy goal is reached.</span></li></ul>
            </div>
            <OasisShot />
          </div>

          <div className="frow">
            <div>
              <span className="eyebrow">Reports</span>
              <h2>Who knew what, by question</h2>
              <p className="lead">One row per student, their best attempt. Per-question tallies in the same shape for a live game and a homework. Right at first try and right in the end. Download as CSV or Excel.</p>
              <ul><li><span><b>Over time.</b> Class and school reports by week, term or standard.</span></li><li><span><b>Student questions.</b> A student asks about a question after the game; you answer from the report.</span></li><li><span><b>A one-minute summary</b> drafted from the tallies, never from names.</span></li></ul>
            </div>
            <ReportShot />
          </div>
        </div>
      </section>

      <section id="modes">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Live modes</span><h2>Six ways to host the same quiz</h2><p>Every mode card says what it trains, how long it takes and who plays.</p></div>
          <ModeGrid />
          <p className="muted" style={{ marginTop: 18 }}>On any mode: Confidence bets, end by time or score, late join, a pause on wrong answers, hidden correctness, reactions, lobby music, and any grade&apos;s look.</p>
        </div>
      </section>

      <section className="tinted" style={{ paddingBlock: 48 }}>
        <div className="wrap"><div className="sec-head center" style={{ marginBottom: 24 }}><span className="eyebrow">Question types</span><h2 style={{ fontSize: "clamp(24px, 3vw, 34px)" }}>Sixteen ways to ask</h2></div></div>
        <div className="marquee" aria-label="Question types">
          <ul>
            {[...TYPES, ...TYPES].map((t, i) => (
              <li key={i} aria-hidden={i < TYPES.length ? undefined : true} className={i < TYPES.length ? undefined : "dup"}>
                <TypeChip name={t} i={i % TYPES.length} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="looks">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Game looks</span><h2>Four looks, thirteen grades</h2><p>The school&apos;s colours drive every button and tile; the grade adds its family&apos;s fonts, scene, sound and pace.</p></div>
          <Looks />
        </div>
      </section>

      <section className="tinted" id="trust">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Built right</span><h2>Fair for students, safe for schools</h2></div>
          <div className="badges">
            <div className="badge"><div><b>The server decides every score</b><span>Phones never receive the right answer before a question closes.</span></div></div>
            <div className="badge"><div><b>Colour is never the only cue</b><span>Every answer carries a shape. Read-aloud for younger students. Visible focus everywhere.</span></div></div>
            <div className="badge"><div><b>No passwords stored</b><span>Schools sign in through their own portal. Learners&apos; data stays minimal: name, grade, classes.</span></div></div>
            <div className="badge"><div><b>Works with your systems</b><span>School portal sign-in, OneRoster, LTI 1.3, gradebook outbox, CSV and Excel.</span></div></div>
          </div>
        </div>
      </section>

      <section id="how">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">How it works</span><h2>From sign-up to podium in four steps</h2></div>
          <Steps steps={STEPS} />
        </div>
      </section>

      <section className="tinted" id="faq">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Questions</span><h2>Before you start</h2></div>
          <Faq items={FAQ} />
        </div>
      </section>

      <section id="join">
        <div className="wrap">
          <Band title="Start with one class today" text="Teachers sign up free and host within a minute. Schools get their own page, their colours, accounts for everyone and every result in one place."
                primary={{ href: "/sign-up/teacher", label: "Sign up as a teacher" }} secondary={{ href: "/schools", label: "For schools" }}>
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
