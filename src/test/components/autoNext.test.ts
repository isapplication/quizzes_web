import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AutoNextBar } from "@/components/live/AutoNextBar";
import { LobbyLockButton } from "@/components/live/LobbyLockButton";
import { type AutoNext, NEXT_AFTER_SECONDS, parseAutoNext } from "@/lib/autoNext";
import { sayIn } from "@/lib/say";

const counting: AutoNext = { turn: 2, opens: "QUESTION", standingsShown: true, paused: false, waitingFor: null, endsAt: 20_000 };

const bar = (change: Partial<AutoNext>) => renderToStaticMarkup(createElement(AutoNextBar, {
  next: { ...counting, ...change }, serverNow: () => 10_000, onPause: () => undefined, onCarryOn: () => undefined,
}));

describe("next question opens by itself", () => {
  it("is off first, with the times the API takes", () => {
    expect(NEXT_AFTER_SECONDS).toEqual([0, 5, 10, 20]);
  });

  it("reads the server's countdown, and nothing when there is none", () => {
    expect(parseAutoNext({ type: "autoNext", turn: 2, opens: "QUESTION", standingsShown: true, paused: false, waitingFor: null, endsAt: 20_000 }))
      .toEqual(counting);
    expect(parseAutoNext(null)).toBeNull();
    // A game server from before this option says nothing about it.
    expect(parseAutoNext(undefined)).toBeNull();
    expect(parseAutoNext({ turn: 1, waitingFor: "SOMETHING_NEW" })?.waitingFor).toBeNull();
  });

  it("offers Pause while it counts, and Carry on while it is paused", () => {
    expect(bar({})).toContain("Next question in");
    expect(bar({})).toContain("Pause the countdown");
    expect(bar({ opens: "STANDINGS", standingsShown: false })).toContain("Next screen in");
    const paused = bar({ paused: true, endsAt: 0 });
    expect(paused).toContain("Carry on");
    expect(paused).not.toContain("Next question in");
  });

  it("is read out once, not every second", () => {
    const status = /role="status">([^<]*)</.exec(bar({}))?.[1];
    expect(status).toBe("The next question opens by itself.");
    expect(bar({})).toMatch(/class="gl-pill" aria-hidden="true"/);
  });

  it.each([["PICKS", "every pick and vote"], ["BOARD", "shared board is open"], ["SUMMIT", "at the summit"], ["TALK", "Talk about these answers"]] as const)(
    "says why it waits for %s, with no countdown to pause", (waitingFor, why) => {
      const html = bar({ waitingFor, endsAt: 0 });
      expect(html).toContain(why);
      expect(html).not.toContain("<button");
    });
});

describe("lock the lobby", () => {
  const button = (locked: boolean) => renderToStaticMarkup(createElement(LobbyLockButton, { locked, onChange: () => undefined }));

  it("says what a press does", () => {
    expect(button(false)).toContain("Lock the lobby");
    expect(button(true)).toContain("Open the lobby");
  });

  it("tells a student who is locked out why, in their own language", () => {
    const refusal = "The teacher has locked this game. Ask them to open it again.";
    for (const locale of ["fr", "zh", "pt", "es", "ar"] as const) expect(sayIn(locale).known(refusal)).not.toBe(refusal);
  });
});
