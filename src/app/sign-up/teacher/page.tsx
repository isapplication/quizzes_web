import Link from "next/link";
import { SignUpForm } from "@/components/SignUpForm";
import { PublicShell } from "@/components/ui/SiteChrome";

/** A teacher signs up on their own and starts at once in a personal workspace. */
export default function TeacherSignUp() {
  return (
    <PublicShell narrow>
      <div className="card stack auth-card pub-auth">
        <div className="pub-auth-head">
          <h1>Sign up as a teacher</h1>
          <p>
            Free. Create quizzes, host live games, and your students join with a PIN, no accounts needed.
          </p>
        </div>
        <SignUpForm kind="teacher" />
      </div>
      <p className="pub-aside">
        Signing up for a whole school? <Link href="/sign-up/school">Sign up your school</Link>
      </p>
    </PublicShell>
  );
}
