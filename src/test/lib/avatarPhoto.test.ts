import { describe, expect, it } from "vitest";
import { MAX_PHOTO_BYTES, photoProblem, photoText } from "../../lib/avatarPhoto";

describe("avatar picture", () => {
  it("tells the student where their picture stands", () => {
    expect(photoText(null)).toBe("");
    expect(photoText("PENDING")).toContain("waiting");
    expect(photoText("APPROVED")).toContain("approved");
    expect(photoText("REJECTED")).toContain("Choose another");
  });
  it("refuses a file that cannot be a usable picture before sending it", () => {
    expect(photoProblem({ size: 0, type: "image/png" })).toContain("empty");
    expect(photoProblem({ size: MAX_PHOTO_BYTES + 1, type: "image/png" })).toContain("too large");
    expect(photoProblem({ size: 10, type: "image/svg+xml" })).toContain("JPEG or PNG");
    expect(photoProblem({ size: 10, type: "image/jpeg" })).toBeNull();
  });
});
