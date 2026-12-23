"use client";

import { useState } from "react";
import Link from "next/link";
import { AppFrame } from "@/components/AppFrame";
import { CoursePicker } from "@/components/CoursePicker";
import { isIndependent, isSchoolAdmin, useMe } from "@/lib/me";
import { useSay } from "@/lib/say";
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
  const say = useSay();
  const [saved, setSaved] = useState(false);
  const me = useMe();
  return (
      <div className="stack">
        <PageHeader title={say("My courses")}
                    description={say("The courses you teach, from the grades of your workspace. The library shows these courses first.")} />
        {saved && (
          <div className="alert alert-success" role="status">
            {say.parts("Your courses are saved. {link} to see them.", { link: <Link href="/library">{say("Open the library")}</Link> })}
          </div>
        )}
        {(isIndependent(me) || isSchoolAdmin(me)) && (
          <p className="muted" style={{ margin: 0 }}>
            {say.parts("To change which courses a grade has, or to add a course of your own with a brief, open {link}.", { link: <Link href="/admin/courses">{say("Grades and courses")}</Link> })}
          </p>
        )}
        <CoursePicker title={say("Which courses do you teach?")}
                      intro="Tick the courses for each grade. You need at least one course in every grade."
                      buttonLabel="Save my courses" onSaved={() => setSaved(true)} />
      </div>
  );
}
