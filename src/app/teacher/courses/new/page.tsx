"use client";

import { AppFrame } from "@/components/AppFrame";
import { CourseBuilder } from "@/components/CourseBuilder";

export default function NewCoursePage() {
  return <AppFrame wide><CourseBuilder courseId={null} /></AppFrame>;
}
