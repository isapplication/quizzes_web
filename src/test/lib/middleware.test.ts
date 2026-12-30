// @vitest-environment node
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { middleware } from "@/middleware";

function policyOf(path: string): Map<string, string[]> {
  const policy = middleware(new NextRequest("https://quiz.example" + path)).headers.get("Content-Security-Policy") ?? "";
  return new Map(policy.split("; ").map((rule) => {
    const [name, ...sources] = rule.split(" ");
    return [name, sources];
  }));
}

describe("what a page may run", () => {
  it("lets the PDF reader and the live game's timer have their workers, and no other site", () => {
    for (const path of ["/play", "/teacher/host/123456", "/teacher/quiz/document"]) {
      expect(policyOf(path).get("worker-src")).toEqual(["'self'", "blob:"]);
    }
  });

  it("runs only scripts carrying the page's own nonce", () => {
    const scripts = policyOf("/home").get("script-src") ?? [];
    expect(scripts).toContain("'strict-dynamic'");
    expect(scripts.some((source) => source.startsWith("'nonce-"))).toBe(true);
    expect(scripts).not.toContain("'unsafe-inline'");
    expect(policyOf("/play").get("script-src")).not.toEqual(policyOf("/play").get("script-src"));
  });
});
