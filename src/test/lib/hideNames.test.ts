import { describe, expect, it } from "vitest";
import { readHideNames, shownName, writeHideNames } from "../../lib/hideNames";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
};

describe("hide names: what the class screen calls a player (gap 13)", () => {
  const ids = ["a", "b", "c"];

  it("shows the real name when names are not hidden", () => {
    expect(shownName(false, "b", "Aisha", ids)).toBe("Aisha");
  });

  it("calls a hidden player Player N by join order", () => {
    expect(shownName(true, "a", "Aisha", ids)).toBe("Player 1");
    expect(shownName(true, "c", "Zed", ids)).toBe("Player 3");
  });

  it("never leaks the name for a player past the lobby list's cap", () => {
    expect(shownName(true, "z", "Late Joiner", ids)).toBe("Player");
  });
});

describe("hide names: the per-game choice", () => {
  it("is off until chosen, and remembered per game", () => {
    const store = memory();
    expect(readHideNames("123456", store)).toBe(false);
    writeHideNames("123456", true, store);
    expect(readHideNames("123456", store)).toBe(true);
    expect(readHideNames("654321", store)).toBe(false);
  });

  it("turning it off clears the stored choice", () => {
    const store = memory();
    writeHideNames("123456", true, store);
    writeHideNames("123456", false, store);
    expect(readHideNames("123456", store)).toBe(false);
    expect(store.data.size).toBe(0);
  });

  it("falls back to showing names when no storage is available", () => {
    expect(readHideNames("123456", null)).toBe(false);
    expect(() => writeHideNames("123456", true, null)).not.toThrow();
  });
});
