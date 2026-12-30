"use client";

import { useParams } from "next/navigation";
import { AppFrame } from "@/components/AppFrame";
import { CourseBuilder } from "@/components/CourseBuilder";

export default function EditCoursePage() {
  const { courseId } = useParams<{ courseId: string }>();
  return <AppFrame wide><CourseBuilder key={courseId} courseId={courseId} /></AppFrame>;
}
