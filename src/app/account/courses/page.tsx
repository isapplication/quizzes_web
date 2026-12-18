"use client";

import { useState } from "react";
import Link from "next/link";
import { AppFrame } from "@/components/AppFrame";
import { CoursePicker } from "@/components/CoursePicker";
import { isIndependent, isSchoolAdmin, useMe } from "@/lib/me";
import { PageHeader } from "@/components/ui/States";

/** My courses: change the courses you teach at any time; the library shows these first. */
export default function MyCoursesRoute() {
  return (
    <AppFrame>
      <MyCourses />
    </AppFrame>
  );
}

function MyCourses() {
  const [saved, setSaved] = useState(false);
  const me = useMe();
  return (
      <div className="stack">
        <PageHeader title="My courses"
                    description="The courses you teach, from the grades of your workspace. The library shows these courses first." />
        {saved && (
          <div className="alert alert-success" role="status">
            Your courses are saved. <Link href="/library">Open the library</Link> to see them.
          </div>
        )}
        {(isIndependent(me) || isSchoolAdmin(me)) && (
          <p className="muted" style={{ margin: 0 }}>
            To change which courses a grade has, or to add a course of your own with a brief, open{" "}
            <Link href="/admin/courses">Grades and courses</Link>.
          </p>
        )}
        <CoursePicker title="Which courses do you teach?"
                      intro="Tick the courses for each grade. You need at least one course in every grade."
                      buttonLabel="Save my courses" onSaved={() => setSaved(true)} />
      </div>
  );
}
