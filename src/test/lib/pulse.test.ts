import { describe, expect, it } from "vitest";
import { missText, pulseTitle } from "../../lib/pulse";

describe("class pulse words", () => {
  it("says how many missed in a row", () => {
    expect(missText(1)).toBe("missed the last question");
    expect(missText(3)).toBe("missed the last 3 in a row");
  });
  it("titles the panel by how many may need help", () => {
    expect(pulseTitle(0)).toBe("Class pulse: nobody is stuck");
    expect(pulseTitle(1)).toBe("Class pulse: 1 student may need help");
    expect(pulseTitle(4)).toBe("Class pulse: 4 students may need help");
  });
});
