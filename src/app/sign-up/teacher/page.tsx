import { StageHead } from "@/components/ui/PublicStage";
import Link from "next/link";
import { SignUpForm } from "@/components/SignUpForm";
import { PublicShell } from "@/components/ui/SiteChrome";

/** A teacher signs up on their own and starts at once in a personal workspace. */
export default function TeacherSignUp() {
  return (
    <PublicShell narrow>
      <StageHead title="Sign up as a teacher">
        <p>
        Free. Create quizzes, host live games, and your students join with a PIN, no accounts needed.
        </p>
      </StageHead>
      <div className="card stack auth-card pub-auth">
        <SignUpForm kind="teacher" />
      </div>
      <p className="pub-aside">
        Signing up for a whole school? <Link href="/sign-up/school">Sign up your school</Link>
      </p>
    </PublicShell>
  );
}
