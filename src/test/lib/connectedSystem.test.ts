import { describe, expect, it } from "vitest";
import {
  addressesFromBase,
  addressesFromParts,
  followsBase,
  BASE_PATTERN,
  isBaseOnly,
  partsFromAddresses,
  type SystemParts,
} from "../../lib/connectedSystem";

const SCHOOL = "7d3f6c2a-1b8e-4c55-9a51-2f0d4b8e6a01";

/** The stand-in school system: one host, its own paths, the school's id in each of them. */
const STAND_IN: SystemParts = {
  base: "http://localhost:9000",
  issuerPath: "/schools/{school}",
  signInPath: "/sign-in?school={school}",
  rosterPath: "/api/roster/v1/schools/{school}",
  eventsPath: "/api/events/v1/schools/{school}",
};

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

describe("a school system's addresses from one base and its own paths", () => {
  it("joins each path to the base and fills in the school's id", () => {
    expect(addressesFromParts(STAND_IN, SCHOOL)).toEqual({
      issuer: `http://localhost:9000/schools/${SCHOOL}`,
      signInUrl: `http://localhost:9000/sign-in?school=${SCHOOL}`,
      rosterUrl: `http://localhost:9000/api/roster/v1/schools/${SCHOOL}`,
      eventsUrl: `http://localhost:9000/api/events/v1/schools/${SCHOOL}`,
    });
  });

  it("takes a path written without its leading slash, and a base with a trailing one", () => {
    const a = addressesFromParts({ ...STAND_IN, base: "http://localhost:9000/", signInPath: "sign-in" }, SCHOOL);
    expect(a.signInUrl).toBe("http://localhost:9000/sign-in");
  });

  it("uses the base itself as the issuer when the issuer path is empty", () => {
    expect(addressesFromParts({ ...STAND_IN, issuerPath: "  " }, SCHOOL).issuer).toBe("http://localhost:9000");
  });

  it("leaves an address out when its path is empty, and gives nothing without a base", () => {
    expect(addressesFromParts({ ...STAND_IN, eventsPath: "" }, SCHOOL).eventsUrl).toBe("");
    expect(addressesFromParts({ ...STAND_IN, base: " " }, SCHOOL).signInUrl).toBe("");
  });

  it("splits saved addresses back into the base and paths it came from", () => {
    expect(partsFromAddresses(addressesFromParts(STAND_IN, SCHOOL), SCHOOL)).toEqual(STAND_IN);
  });

  it("will not split addresses that sit on different hosts", () => {
    const a = addressesFromParts(STAND_IN, SCHOOL);
    expect(partsFromAddresses({ ...a, rosterUrl: "https://roster.example.org/v1" }, SCHOOL)).toBeNull();
    expect(partsFromAddresses({ issuer: "not an address", signInUrl: "", rosterUrl: "", eventsUrl: "" }, SCHOOL)).toBeNull();
  });

  it("takes a base of scheme, host and port only", () => {
    expect(isBaseOnly("http://localhost:9000")).toBe(true);
    expect(isBaseOnly("https://sms.example.org/")).toBe(true);
    expect(isBaseOnly("https://sms.example.org/schools")).toBe(false);
    expect(isBaseOnly("https://sms.example.org?school=1")).toBe(false);
    expect(isBaseOnly("  ")).toBe(false);
  });

  it("has a field pattern browsers accept, agreeing with that rule", () => {
    // How a browser compiles a pattern attribute: anchored, with the v flag.
    const field = new RegExp(`^(?:${BASE_PATTERN})$`, "v");
    for (const base of ["http://localhost:9000", "https://sms.example.org/", " https://sms.example.org ", "https://sms.example.org/schools",
      "https://sms.example.org?school=1", "https://sms.example.org#a", "sms.example.org"]) {
      expect([base, field.test(base)]).toEqual([base, isBaseOnly(base)]);
    }
    expect(field.test("ftp://sms.example.org")).toBe(false);
  });
});
