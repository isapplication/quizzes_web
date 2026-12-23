import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";
import { middleware } from "../../middleware";

// Paper cards are read with the camera and students record spoken or filmed answers: the page rules must let them.
describe("camera, microphone and recordings", () => {
  it("our own pages may ask for the camera and microphone, other sites in a frame may not", async () => {
    const all = (await nextConfig.headers!()).find((h) => h.source === "/:path*")!;
    const policy = all.headers.find((h) => h.key === "Permissions-Policy")!.value;
    expect(policy).toBe("camera=(self), microphone=(self), geolocation=()");
  });
  it("a recording plays back before it is sent", () => {
    const csp = middleware(new NextRequest("http://localhost/a/ABCD2345")).headers.get("content-security-policy");
    expect(csp).toContain("media-src 'self' blob:");
    expect(csp).toContain("default-src 'self'");
  });
});
