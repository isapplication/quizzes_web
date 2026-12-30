import { StageHead } from "@/components/ui/PublicStage";
import type { Metadata } from "next";
import Link from "next/link";
import { PublicShell } from "@/components/ui/SiteChrome";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: "Help & contact" };

type Faq = { q: string; a: React.ReactNode };

/** The questions, grouped into sections; each section gets an h2 and a link in "On this page". */
const SECTIONS: { id: string; title: string; faqs: Faq[] }[] = [
  {
    id: "getting-started",
    title: "Getting started",
    faqs: [
      { q: "How do I start?", a: <>A teacher can <Link href="/sign-up/teacher">sign up on their own</Link> and host a game straight away. A school can <Link href="/sign-up/school">sign up as a school</Link> to give its teachers and students their own accounts. Both are free and need no approval.</> },
      { q: "How do I join my school?", a: <>Your school admin invites you by email: open the link in it to join, with your existing account or a new password. If your school uses your email&apos;s domain on {BRAND.name}, you can also ask to join under <Link href="/workspaces">Your workspaces</Link>.</> },
    ],
  },
  {
    id: "signing-in",
    title: "Signing in",
    faqs: [
      { q: "How do teachers and admins sign in?", a: <>On the <Link href="/sign-in">sign-in page</Link>, with their email and password, or with a 6-digit code we email them. One account works for every school they belong to.</> },
      { q: "How do students sign in?", a: <>On their school&apos;s own {BRAND.name} page, with the username and password their school gave them. Find the school from the home page.</> },
      { q: "I can't sign in.", a: <>Choose &quot;Forgot password?&quot; on the sign-in page, and we email you a 6-digit code. Students: ask your teacher to reset your password. If it keeps failing, write to us.</> },
    ],
  },
  {
    id: "games",
    title: "Live games",
    faqs: [
      { q: "How do students join a game?", a: <>The teacher shows a game PIN on the board; students type it on the <Link href="/play">join page</Link>.</> },
    ],
  },
  {
    id: "making-quizzes",
    title: "Making quizzes",
    faqs: [
      { q: "How do I add ready questions to my quiz?", a: <>Open your quiz in the editor and choose &quot;Pick ready questions&quot; under &quot;Add a question&quot;. Search the {BRAND.name} library, your own quizzes or quizzes your colleagues shared, tick the questions you want and choose &quot;Add to my quiz&quot;. Each one is added as your own copy, with its answer and explanation, so you can change it. Changing your copy never changes the original, and &quot;Undo&quot; takes the added questions out again.</> },
      { q: "Can I make questions from a web page?", a: <>If you see &quot;A web page&quot; under &quot;Draft from&quot; in AI Studio, yes: choose it, paste the page&apos;s address and choose &quot;Draft&quot;. The page must be open to everyone, with no sign-in, and {BRAND.name} reads up to 20,000 characters of its text. A PDF link, a video or a page that needs JavaScript can&apos;t be read: download the PDF, or copy the text and use &quot;Pasted text&quot;. Use pages you are allowed to use, and read each question before you publish: it is checked against the page, not against other sources. Staff see the page&apos;s address on the quiz; students don&apos;t.</> },
      { q: "What are idea cards?", a: <>On your home page, &quot;Get ideas&quot; shows short lesson ideas, such as &quot;Last five minutes&quot;. Choose &quot;Use this idea&quot;, pick your grade, course and topic, and {BRAND.name} makes a draft quiz of your own: library questions where the library has them, and a starting line for you to finish where it has none. The window tells you how many of each before you make the draft. A draft is never published for you, and idea cards do not use AI.</> },
      { q: "How do I keep my quizzes in order?", a: <>If you see &quot;New folder&quot; under My quizzes on your home page, choose it and name the folder. Then open the ⋯ menu of a quiz and choose &quot;Move to folder&quot;, or choose &quot;Select several&quot; to move many at once. &quot;Add to favourites&quot; in the same menu also works in the library. Your folders are yours alone unless you share them. Folders and favourites are the same on your laptop, tablet and phone.</> },
      { q: "How do I share quizzes with my team only?", a: <>If you see &quot;Staff groups&quot; in the menu, make a group there and add your colleagues by name. Then open the ⋯ menu of a published quiz or of a folder, choose &quot;Share with colleagues…&quot; and tick the group. They find it under &quot;Shared with me&quot;, and can host it, assign it or use a copy; only you and your school&apos;s admins can change it. A shared folder opens your own quizzes in it, and {BRAND.name} asks you before a private quiz goes into one. When you stop sharing, copies they made stay theirs.</> },
      { q: "I deleted a quiz by mistake. Can I get it back?", a: <>If you see &quot;Trash&quot; under My quizzes on your home page, yes, for 30 days: choose it, then &quot;Restore&quot;. The quiz comes back to its folder. If you don&apos;t see it, your school does not have the trash yet, and a deleted quiz can&apos;t be restored. Results of games and homework stay in your reports either way.</> },
    ],
  },
  {
    id: "stories",
    title: "Stories",
    faqs: [
      { q: "How do I make a story for my students to read?", a: <>If you see &quot;Write a story&quot; under &quot;Create&quot;, choose it. Write short pages with pictures or videos, add check questions where you want them, publish it and assign it to your class. Students read it on their own, and can stop and go on later.</> },
      { q: "Can I use a PDF?", a: <>Yes. In the story, choose &quot;Add a document&quot;. Your own browser draws each page as a picture, and only those pictures are kept. The file itself is not sent. Check that you are allowed to use the document.</> },
      { q: "A video in a story does not play. Why?", a: <>Some schools block YouTube on their network. That is why every video page also has a line of text: the student can read it and go on.</> },
    ],
  },
  {
    id: "courses",
    title: "Courses",
    faqs: [
      { q: "How do I put stories and quizzes in order for my class?", a: <>If you see &quot;Make a course&quot; under Assignments on your home page, choose it. Name the course, choose the class, add 2 to 10 steps and choose &quot;Save course&quot;. Your students find it under &quot;My courses&quot; on their home page.</> },
      { q: "I deleted a story that is a step of a course. What happens?", a: <>Students can still do the step. The course tells you that the story is in your trash, and you can restore it there. Deleting the course itself keeps its steps as ordinary assignments, with their results.</> },
    ],
  },
  {
    id: "turn-and-find",
    title: "3D questions",
    faqs: [
      { q: "How do I add a 3D object to a question?", a: <>Open the quiz in the editor. If you see &quot;Make a 3D maths set&quot;, it makes questions about cubes, slices and solids for you to look at and add. For one of your own, use &quot;3D object&quot; under a question.</> },
      { q: "The object doesn't turn on a student's device. What now?", a: <>That device shows no 3D, or the student chose the flat view. The flat pictures show the object from two sides, so every question can still be answered.</> },
    ],
  },
  {
    id: "word-lists",
    title: "Word lists",
    faqs: [
      { q: "How do my students practise the words of a new language?", a: <>If you see &quot;Word lists&quot; under &quot;Start something&quot; on your home page, make a list there and give it to a class of grade 3 or above. Students find it on their own home page under &quot;Words to practise&quot;.</> },
      { q: "A word has no sound. Why?", a: <>It has no recording, and the student&apos;s device has no voice for that language. Record the word in the list, and every student hears it.</> },
    ],
  },
  {
    id: "quiz-themes",
    title: "Quiz themes",
    faqs: [
      { q: "Can one quiz have its own colours and picture?", a: <>If you see &quot;Theme&quot; in the quiz editor, choose &quot;Add a theme&quot; there. Pick two colours and, if you like, a picture for the class screen. When you host the quiz, its own theme is already chosen under &quot;Skin&quot;.</> },
      { q: "My theme does not show in a game. Why?", a: <>Look under &quot;Skin&quot; before you host: another one may be chosen. A school admin can also keep one look for every game in Brand settings; your theme is then kept, and not shown.</> },
    ],
  },
  {
    id: "your-school",
    title: "Your school",
    faqs: [
      { q: "Can we use our own logo and colours?", a: <>Yes. Your school admin sets the logo, browser icon, colours and terms in Brand settings.</> },
      { q: "Can we choose the theme or how the join page looks?", a: <>The IS Quiz team picks the theme and the join page look for every school, and both always use your school&apos;s own logo and colours from Brand settings. If your school needs a different one, write to us and we can change it for your school alone.</> },
    ],
  },
];

export default function HelpPage() {
  return (
    <PublicShell narrow>
      <StageHead title="Help & contact">
        <p>Answers to common questions, and how to reach us.</p>
      </StageHead>
      <article className="card pub-legal">
        <nav className="pub-toc" aria-labelledby="help-toc-title">
          <h2 id="help-toc-title">On this page</h2>
          <ul>
            {SECTIONS.map((s) => <li key={s.id}><a href={"#" + s.id}>{s.title}</a></li>)}
            <li><a href="#contact">Contact us</a></li>
          </ul>
        </nav>
        {SECTIONS.map((s) => (
          <section key={s.id} aria-labelledby={s.id}>
            <h2 id={s.id}>{s.title}</h2>
            {s.faqs.map((f) => (
              <div key={f.q}>
                <h3>{f.q}</h3>
                <p>{f.a}</p>
              </div>
            ))}
          </section>
        ))}
        <section aria-labelledby="contact">
          <h2 id="contact">Contact us</h2>
          <p>Can&apos;t find your answer? Write to <a href={`mailto:${BRAND.supportEmail}`}>{BRAND.supportEmail}</a> and we&apos;ll reply within one working day.</p>
        </section>
      </article>
    </PublicShell>
  );
}
