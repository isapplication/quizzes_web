import { describe, expect, it } from "vitest";
import { missingNumbers, missingText, needsRecording, stillMissing } from "../../lib/recordingRequired";

describe("questions that need a recording (Part run P16)", () => {
  const state = { recordingRequired: [1, 3], recorded: [3] };

  it("knows which still need one, counting what this page sent", () => {
    expect(needsRecording(state, 1)).toBe(true);
    expect(needsRecording(state, 0)).toBe(false);
    expect(needsRecording(null, 1)).toBe(false);
    expect(stillMissing(state, 1, [])).toBe(true);
    expect(stillMissing(state, 1, [1])).toBe(false);
    expect(stillMissing(state, 3, [])).toBe(false);
    expect(missingNumbers(state, [])).toEqual([2]);
    expect(missingNumbers({}, [])).toEqual([]);
  });

  it("tells the teacher what is missing", () => {
    expect(missingText([2])).toBe("Recording missing: question 2");
    expect(missingText([2, 5])).toBe("Recordings missing: questions 2, 5");
    expect(missingText([])).toBeNull();
    expect(missingText(undefined)).toBeNull();
  });
});
