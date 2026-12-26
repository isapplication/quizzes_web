import { describe, expect, it } from "vitest";
import { stopsOnReason } from "@/lib/stopOnReason";

const closed = { qtype: "QUIZ", explanation: "Because the water is faster there.", answered: 10, correctCount: 4 };

describe("Stop on the reason", () => {
  it("stops when fewer than half of the answers were right, or nobody answered", () => {
    expect(stopsOnReason(closed)).toBe(true);
    expect(stopsOnReason({ ...closed, answered: 0, correctCount: 0 })).toBe(true);
    expect(stopsOnReason({ ...closed, correctCount: 5 })).toBe(false);
    expect(stopsOnReason({ ...closed, answered: 1, correctCount: 1 })).toBe(false);
  });

  it("goes straight to the results without a reason, a right answer or the count", () => {
    expect(stopsOnReason({ ...closed, explanation: null })).toBe(false);
    expect(stopsOnReason({ ...closed, explanation: "  " })).toBe(false);
    expect(stopsOnReason({ ...closed, qtype: "POLL" })).toBe(false);
    expect(stopsOnReason({ ...closed, correctCount: undefined })).toBe(false);
  });
});
