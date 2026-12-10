import { describe, expect, it } from "vitest";
import { awayEpisodes, focusText } from "../../lib/focusCheck";

describe("test mode: the focus check (gap 14)", () => {
  it("counts a trip away once, however many events the browser fires for it", () => {
    let away = 0;
    const watch = awayEpisodes(() => away++);
    watch.leave();   // the page is hidden
    watch.leave();   // and the window blurs
    expect(away).toBe(1);
    watch.back();    // the page is visible again
    watch.back();    // and the window is focused
    watch.leave();
    expect(away).toBe(2);
  });

  it("does not count being back when the student never left", () => {
    let away = 0;
    const watch = awayEpisodes(() => away++);
    watch.back();
    expect(away).toBe(0);
  });

  it("tells a teacher how often a student left the page, only for a test", () => {
    expect(focusText(false, 3)).toBeNull();
    expect(focusText(undefined, 3)).toBeNull();
    expect(focusText(true, 0)).toBe("Stayed on the test");
    expect(focusText(true, undefined)).toBe("Stayed on the test");
    expect(focusText(true, 1)).toBe("Left the page 1 time");
    expect(focusText(true, 4)).toBe("Left the page 4 times");
  });
});
