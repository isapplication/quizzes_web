"use client";

import "@/theme/staff-groups.css";
import { Folder as FolderIcon } from "lucide-react";
import Link from "next/link";
import type { SharedFolder } from "@/lib/quizFolders";
import { useSay } from "@/lib/say";

/** The folders colleagues share with the teacher, as cards that open them. */
export function SharedFolders({ folders }: { folders: SharedFolder[] }) {
  const say = useSay();
  if (folders.length === 0) return null;
  return (
    <ul className="sg-folders" aria-label={say("Shared folders")}>
      {folders.map((f) => (
        <li key={f.folderId}>
          <Link className="card" href={"/teacher/shared/" + f.folderId} prefetch={false}>
            <FolderIcon aria-hidden="true" />
            <span><strong><bdi>{f.name}</bdi></strong><span className="muted">{say("Shared folder · by {name}", { name: f.ownerName })}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
