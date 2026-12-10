import { describe, expect, it } from "vitest";
import { BACK_ONLINE, offlineText } from "../../lib/online";

describe("offline notice", () => {
  it("tells a game player to keep the page open, and what happens next", () => {
    expect(offlineText("game")).toContain("joins again by itself");
  });
  it("tells an assignment student what is saved and what is not", () => {
    expect(offlineText("assignment")).toContain("can't be marked");
    expect(offlineText("assignment")).toContain("saved");
  });
  it("says when the connection is back", () => {
    expect(BACK_ONLINE).toBe("You're back online.");
  });
});
