import { describe, expect, it } from "vitest";
import { readQuietMode, writeQuietMode } from "../../lib/quietMode";

const memory = () => {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
    data,
  };
};

describe("quiet mode: the per-game choice (New gaps run N1)", () => {
  it("is off until chosen, and remembered per game", () => {
    const store = memory();
    expect(readQuietMode("123456", store)).toBe(false);
    writeQuietMode("123456", true, store);
    expect(readQuietMode("123456", store)).toBe(true);
    expect(readQuietMode("654321", store)).toBe(false);
  });

  it("turning it off clears the stored choice", () => {
    const store = memory();
    writeQuietMode("123456", true, store);
    writeQuietMode("123456", false, store);
    expect(readQuietMode("123456", store)).toBe(false);
    expect(store.data.size).toBe(0);
  });

  it("falls back to not-quiet when no storage is available", () => {
    expect(readQuietMode("123456", null)).toBe(false);
    expect(() => writeQuietMode("123456", true, null)).not.toThrow();
  });
});
