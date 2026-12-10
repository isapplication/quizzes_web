/** Gap 38: a student's own picture as their avatar, approved by a teacher. The API checks and decides; these only shape what people read. */
export type PhotoStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface PhotoRequest { userId: string; name: string; uploadedAt: string }

/** Pictures larger than this are not even sent (the API refuses them too). */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** What the student reads about their picture; empty when they have none. */
export function photoText(status: PhotoStatus | null | undefined): string {
  switch (status) {
    case "PENDING": return "Your picture is waiting for your teacher to approve it. Only you and your teachers can see it.";
    case "APPROVED": return "Your teacher approved your picture. It is your avatar now. Only you and your teachers can see it.";
    case "REJECTED": return "Your teacher did not approve that picture. Choose another one.";
    default: return "";
  }
}

/** A problem in words when this file cannot be sent; null when it can. */
export function photoProblem(file: { size: number; type: string }): string | null {
  if (file.size <= 0) return "That picture is empty. Choose another.";
  if (file.size > MAX_PHOTO_BYTES) return "That picture is too large (up to 5 MB). Choose a smaller one.";
  if (file.type !== "image/jpeg" && file.type !== "image/png") return "Choose a JPEG or PNG picture.";
  return null;
}
