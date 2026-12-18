import { describe, expect, it } from "vitest";
import { addressesFromBase, followsBase } from "../../lib/connectedSystem";

describe("a school system's addresses from its base address", () => {
  it("builds the issuer and the three addresses, without a trailing slash", () => {
    expect(addressesFromBase(" https://sms.example.org/my-school/ ")).toEqual({
      issuer: "https://sms.example.org/my-school",
      signInUrl: "https://sms.example.org/my-school/quizzes-games/launch",
      rosterUrl: "https://sms.example.org/my-school/api/v1/quizzes-games/roster",
      eventsUrl: "https://sms.example.org/my-school/api/v1/quizzes-games/events",
    });
  });

  it("gives nothing for an empty base", () => {
    expect(addressesFromBase("  ").signInUrl).toBe("");
  });

  it("knows saved addresses that follow the base from ones set separately", () => {
    const saved = addressesFromBase("https://sms.example.org/s");
    expect(followsBase(saved)).toBe(true);
    expect(followsBase({ ...saved, rosterUrl: null })).toBe(false);
    expect(followsBase({ ...saved, signInUrl: "https://other.example.org/login" })).toBe(false);
  });
});
