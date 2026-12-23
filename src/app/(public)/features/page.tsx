import { LookScene } from "@/components/theme/LookScene";
import Link from "next/link";
import type { Metadata } from "next";
import { AiShot, Band, Looks, ConsentModesNote, ModeGrid, OasisShot, ReportShot, TYPES, TypeChip } from "@/components/site/SiteBits";
import { GAME_MODE_COUNT, QUESTION_TYPE_NAMES } from "@/lib/siteFeatures";

export const metadata: Metadata = {
  title: "Features",
  description: GAME_MODE_COUNT + " ways to host a live game, " + QUESTION_TYPE_NAMES.length + " question types, AI that drafts but never publishes, homework that grows an oasis, and reports a teacher can act on.",
};

/** Everything the product does, in the same system as the home page. */
export default function Features() {
  return (
    <>
      <div className="room">
        <LookScene at="room" />
        <div className="wrap">
          <div>
            <p className="kicker"><i />Features</p>
            <h1>Everything a class needs to <em>play and learn</em></h1>
            <p className="lead">{GAME_MODE_COUNT} ways to host, {QUESTION_TYPE_NAMES.length} question types, AI that drafts but never publishes, homework that grows an oasis, reports a teacher can act on. All of it in a school&apos;s own colours.</p>
            <div className="cta"><Link className="btn btn-gold btn-big" href="/sign-up/teacher">Sign up free</Link><Link className="btn btn-ghost btn-big" href="#modes">Game modes</Link></div>
          </div>
          <Looks />
        </div>
      </div>

      <section id="modes">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Live modes</span><h2>{GAME_MODE_COUNT} ways to host a live game</h2><p>Pick the mode when you host. Every card says what it trains, its ideal time and who plays.</p></div>
          <ModeGrid />
          <ConsentModesNote />
          <div className="badges" style={{ marginTop: 20 }}>
            <div className="badge"><div><b>Confidence bets</b><span>150, 300 or 500 points on an answer you&apos;re sure of.</span></div></div>
            <div className="badge"><div><b>End by time or score</b><span>Late join, a pause on wrong answers, hidden correctness.</span></div></div>
            <div className="badge"><div><b>Reactions and music</b><span>Four lobby tunes, one per family, made in the browser.</span></div></div>
            <div className="badge"><div><b>Rejoin after refresh</b><span>A player who drops keeps their score and place.</span></div></div>
          </div>
        </div>
      </section>

      <section className="tinted" id="types">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Question types</span><h2>{QUESTION_TYPE_NAMES.length} ways to ask, every one scored on the server</h2><p>Phones never receive the right answer before a question closes. Each answer carries a shape as well as a colour.</p></div>
          <div className="pchips" style={{ gap: 10 }}>
            {TYPES.map((t, i) => <span key={t} className="pchip" style={{ minHeight: 40, fontSize: 14 }}><TypeChip name={t} i={i} /></span>)}
          </div>
          <div className="modes" style={{ marginTop: 28 }}>
            <div className="mode"><h3>Pictures everywhere</h3><p>A picture on the question, one per answer, or a picture that uncovers in steps. Uploads are checked by their first bytes and served safely.</p></div>
            <div className="mode"><h3>Read aloud</h3><p>Younger students tap to hear the question and the answers spoken, in the browser, nothing to install.</p></div>
            <div className="mode"><h3>Maths that reads</h3><p>Fractions, powers and symbols render properly in questions and answers, on the board and on phones.</p></div>
          </div>
        </div>
      </section>

      <section id="ai">
        <div className="wrap frow">
          <div>
            <span className="eyebrow">AI Studio</span>
            <h2>AI drafts. You publish.</h2>
            <p className="lead">A topic, a grade and a type. Paste a page of notes or a PDF if you like. AI drafts, a second check answers each question without the key and must agree, and you approve.</p>
            <ul><li><span><b>Every live type.</b> Quiz, true/false, slider, puzzle, categorise and the rest.</span></li><li><span><b>Provenance kept.</b> Which model and which prompt version, per question.</span></li><li><span><b>Your key or ours.</b> Bring your own AI key with a monthly ceiling, or use the sample draft at no cost.</span></li><li><span><b>Topic text is data, never instructions.</b></span></li></ul>
          </div>
          <AiShot />
        </div>
      </section>

      <section className="tinted" id="homework">
        <div className="wrap frow flip">
          <div>
            <span className="eyebrow">Assignments and Oasis</span>
            <h2>Homework at each student&apos;s pace, with a world to grow</h2>
            <ul><li><span><b>A link, not a timer.</b> Signed in or with a nickname; a signed-in student carries on from any device.</span></li><li><span><b>Goals.</b> Finish after N right, or keep wrong questions coming back until an accuracy goal is reached. 1 to 10 attempts each.</span></li><li><span><b>Oasis.</b> Right answers earn water. Every 3, 5 or 10 answers a 20-second build break opens: eight things, each with its cost and a bonus on every later right answer.</span></li><li><span><b>Honest by design.</b> No luck, nothing taken away, grades never change. K–2 grows automatically.</span></li></ul>
          </div>
          <OasisShot />
        </div>
      </section>

      <section id="reports">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Reports</span><h2>Reports a teacher can act on</h2><p>One row per student, their best attempt. The same per-question shape for a live game and a homework. Download as CSV or Excel.</p></div>
          <ReportShot full />
          <div className="modes" style={{ marginTop: 20 }}>
            <div className="mode"><h3>Over time</h3><p>Class and school reports by week, term or standard, with the questions a class keeps getting wrong.</p></div>
            <div className="mode"><h3>Student questions</h3><p>A student asks about a question after the game; the teacher answers from the report.</p></div>
            <div className="mode"><h3>AI summary</h3><p>A one-minute read of a class&apos;s results, drafted from the tallies, never from names.</p></div>
          </div>
        </div>
      </section>

      <section className="tinted">
        <div className="wrap">
          <Band title="Try it with your next lesson" text="Sign up free, pick a ready quiz for your grade, and have a PIN on the board in a minute."
                primary={{ href: "/sign-up/teacher", label: "Sign up as a teacher" }} secondary={{ href: "/schools", label: "For schools" }}>
            <strong>What a teacher gets, free</strong>
            <ul><li>Every mode and question type</li><li>AI Studio with a sample draft, no key needed</li><li>The K–12 library</li><li>Reports and downloads</li></ul>
          </Band>
        </div>
      </section>
    </>
  );
}
