"use client";

import { useState } from "react";
import Link from "next/link";
import { AppFrame } from "@/components/AppFrame";
import { CoursePicker } from "@/components/CoursePicker";
import { PageHeader } from "@/components/ui/States";

/** My courses: change the courses you teach at any time; the library shows these first. */
export default function MyCoursesRoute() {
  const [saved, setSaved] = useState(false);
  return (
    <AppFrame>
      <div className="stack">
        <PageHeader title="My courses"
                    description="The courses you teach, from the grades of your workspace. The library shows these courses first." />
        {saved && (
          <div className="alert alert-success" role="status">
            Your courses are saved. <Link href="/library">Open the library</Link> to see them.
          </div>
        )}
        <CoursePicker title="Which courses do you teach?"
                      intro="Tick the courses for each grade. You need at least one course in every grade."
                      buttonLabel="Save my courses" onSaved={() => setSaved(true)} />
      </div>
    </AppFrame>
  );
}
