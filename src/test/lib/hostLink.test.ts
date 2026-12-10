import { describe, expect, it } from "vitest";
import { hostLink, keyFromHash } from "../../lib/hostLink";

describe("host link", () => {
  it("puts the secret after the # so no server sees it", () => {
    const link = hostLink("https://app.example.org/", "123456", "abcDEF_-0123456789abcdefgh");
    expect(link).toBe("https://app.example.org/host/123456#abcDEF_-0123456789abcdefgh");
    expect(link.split("#")[0]).not.toContain("abcDEF");
  });
  it("reads the secret back from the fragment", () => {
    expect(keyFromHash("#abcDEF_-0123456789abcdefgh")).toBe("abcDEF_-0123456789abcdefgh");
  });
  it("refuses a missing, short, odd or badly encoded secret", () => {
    expect(keyFromHash("")).toBeNull();
    expect(keyFromHash("#short")).toBeNull();
    expect(keyFromHash("#<script>alert(1)</script>0123456789")).toBeNull();
    expect(keyFromHash("#%E0%A4%A")).toBeNull();
  });
});
