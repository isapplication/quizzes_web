import Link from "next/link";
import type { Metadata } from "next";
import { FindSchool } from "@/components/FindSchool";
import { Band, Faq, Steps } from "@/components/site/SiteBits";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: "For schools",
  description: "A page with your name and colours, sign-in through your school portal, rosters synced, scores back to the gradebook. Set up in an afternoon.",
};

const STEPS = [
  { title: "Register", text: "School name, country and an admin email. A confirmation link valid for 24 hours." },
  { title: "Brand", text: "Logo, icon, primary and secondary colours, a background, your own terms text." },
  { title: "Connect", text: "Your school portal signs everyone in (OpenID Connect). Rosters and classes sync from it." },
  { title: "Play", text: "Teachers host from day one; students find the school page by its code or name." },
];

const CAPS = [
  { t: "Your portal is the sign-in", p: BRAND.name + " stores no passwords and has no password login. Suspend a school, and its people are signed out at their next click." },
  { t: "Rosters that stay right", p: "Classes and students come from your portal or a OneRoster import. Teachers see their classes; students see their homework on their home page." },
  { t: "Scores to the gradebook", p: "A finished game or homework queues its results for your system through an outbox that retries. LTI 1.3 for an LMS." },
  { t: "Reports over time", p: "By class, by term, by standard. A school report for the head, a class report for the teacher, an export for the data office." },
  { t: "Every grade's own look", p: "Four looks from Kindergarten to Grade 12, each in your colours. Teachers can pick any look for any game." },
  { t: "Learners are minors", p: "Only what a feature needs: display name, grade, classes, locale. No email or phone in links or logs. Uploads checked, served safely." },
];

const FAQ = [
  { q: "Do you store our students' passwords?", a: "No. Sign-in goes through your school portal with OpenID Connect; " + BRAND.name + " never sees a password." },
  { q: "Can we use our own colours and logo?", a: "Yes. Brand settings cover the logo, icon, colours, a background and your terms text. Everything, including the game screens, follows them." },
  { q: "How do results reach our gradebook?", a: "Through an outbox: each finished game or homework queues a result that is delivered to your system and retried if it fails. An LMS connects through LTI 1.3." },
  { q: "What if a teacher already has a free account?", a: "They join the school's workspace and keep their quizzes. School admins can change roles and archive or restore people from the console." },
];

/** The schools page: what a school gets, how setup works, the plans, the questions an admin asks. */
export default function Schools() {
  return (
    <>
      <div className="room">
        <div className="wrap">
          <div>
            <p className="kicker"><i />For schools</p>
            <h1>Your school&apos;s own <em>game room</em></h1>
            <p className="lead">A page with your name and colours, sign-in through your own school portal, every teacher and student on it, and every result in one place. Set up in an afternoon, nothing to install.</p>
            <div className="cta"><Link className="btn btn-gold btn-big" href="/sign-up/school">Sign up your school</Link><Link className="btn btn-ghost btn-big" href="#setup">How setup works</Link></div>
            <p className="fine"><b>Every grade, every plan</b> · <b>No passwords</b> stored here · Learners&apos; data <b>stays minimal</b></p>
          </div>
          <div className="board" aria-label="A school's own page, in the school's colours">
            <div className="board-bar"><span>/s/your-school</span></div>
            <div className="school-card"><i /><div><b>Your school&apos;s name</b><span>Sign in through the school portal</span></div></div>
            <div className="tiles" style={{ marginTop: 14 }}><div className="tile tile-1">I&apos;m a teacher</div><div className="tile tile-3">I&apos;m a student</div></div>
            <div className="podium" style={{ marginTop: 14 }}>
              <div><b>·</b><span>Brand: logo, icon, colours, background, terms</span></div>
              <div><b>·</b><span>Roster and classes synced from the portal</span></div>
              <div><b>·</b><span>Scores queued back to the gradebook</span></div>
            </div>
          </div>
        </div>
      </div>

      <section id="setup">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Setup</span><h2>Set up in an afternoon</h2><p>Register, confirm by email, pick your colours, connect your portal. The support team switches the school on, and from then on every change is logged.</p></div>
          <Steps steps={STEPS} />
        </div>
      </section>

      <section className="tinted">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">For the whole school</span><h2>Built for a school, not just a classroom</h2></div>
          <div className="modes">{CAPS.map((c) => <div key={c.t} className="mode"><h3>{c.t}</h3><p>{c.p}</p></div>)}</div>
        </div>
      </section>

      <section id="plans">
        <div className="wrap frow">
          <div>
            <span className="eyebrow">Plans</span>
            <h2>Every grade, every feature, on every plan</h2>
            <p className="lead">Game modes, question types, AI Studio and the library are never a paid extra. Plans differ only in what a school needs around them.</p>
          </div>
          <div className="plans">
            <div className="plan"><h3>Teacher</h3><div className="price">Free</div><ul><li>Live games, homework, practice, Oasis</li><li>AI Studio and the K–12 library</li><li>Reports, CSV and Excel</li><li>Students join with a nickname</li></ul><Link className="btn btn-light" href="/sign-up/teacher">Sign up as a teacher</Link></div>
            <div className="plan hot"><h3>School</h3><div className="price">Free <small>for International Schooling partners</small></div><ul><li>Everything in Teacher</li><li>Own page, colours and logo</li><li>Portal sign-in, rosters, gradebook, LTI</li><li>School reports and the admin console</li></ul><Link className="btn btn-primary" href="/sign-up/school">Sign up your school</Link></div>
          </div>
        </div>
      </section>

      <section className="tinted" id="faq">
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow">Questions</span><h2>What school admins ask</h2></div>
          <Faq items={FAQ} />
        </div>
      </section>

      <section>
        <div className="wrap">
          <Band title={"Bring " + BRAND.name + " to every class"} text="Register your school in a minute. The support team confirms it, usually the same day."
                primary={{ href: "/sign-up/school", label: "Sign up your school" }} secondary={{ href: "/help", label: "Talk to support" }}>
            <strong>Already on {BRAND.name}? Find your school</strong>
            <FindSchool />
          </Band>
        </div>
      </section>
    </>
  );
}
