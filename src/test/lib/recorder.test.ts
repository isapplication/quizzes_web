import { describe, expect, it } from "vitest";
import { clock, deviceProblem, kindLabel, MAX_BYTES, MAX_SECONDS, pickMime, sizeProblem } from "../../lib/recorder";

describe("student recordings (gaps 19, 20, 22)", () => {
  it("picks the first format the browser can record", () => {
    expect(pickMime("AUDIO", (m) => m.startsWith("audio/webm"))).toBe("audio/webm;codecs=opus");
    expect(pickMime("VIDEO", (m) => m === "video/mp4")).toBe("video/mp4");
    expect(pickMime("VIDEO", () => false)).toBeNull();
  });

  it("limits sound to a minute and video to half a minute", () => {
    expect(MAX_SECONDS.AUDIO).toBe(60);
    expect(MAX_SECONDS.VIDEO).toBe(30);
  });

  it("writes the timer as minutes and seconds", () => {
    expect(clock(7, 60)).toBe("0:07 of 1:00");
    expect(clock(65, 90)).toBe("1:05 of 1:30");
  });

  it("refuses an empty file or one over the kind's limit, in words", () => {
    expect(sizeProblem("AUDIO", 0)).toMatch(/empty/);
    expect(sizeProblem("AUDIO", 1000)).toBeNull();
    expect(sizeProblem("AUDIO", MAX_BYTES.AUDIO + 1)).toMatch(/5 MB/);
    expect(sizeProblem("VIDEO", MAX_BYTES.VIDEO)).toBeNull();
    expect(sizeProblem("VIDEO", MAX_BYTES.VIDEO + 1)).toMatch(/10 MB/);
    expect(sizeProblem("PHOTO", MAX_BYTES.PHOTO + 1)).toMatch(/photo/);
  });

  it("explains a blocked or missing microphone or camera", () => {
    expect(deviceProblem("NotAllowedError", "AUDIO")).toMatch(/microphone.*Allow/);
    expect(deviceProblem("NotAllowedError", "VIDEO")).toMatch(/camera and microphone/);
    expect(deviceProblem("NotFoundError", "AUDIO")).toMatch(/No microphone/);
    expect(deviceProblem(undefined, "AUDIO")).toMatch(/type your answer/);
  });

  it("names each kind for the teacher", () => {
    expect(kindLabel("AUDIO")).toBe("Sound recording");
    expect(kindLabel("VIDEO")).toBe("Video");
    expect(kindLabel("PHOTO")).toBe("Photo");
  });
});
