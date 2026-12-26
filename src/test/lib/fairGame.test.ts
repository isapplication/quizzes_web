import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fairPlayLine, heldGuestsLine, MAX_GUEST_CAP, raisedCap } from "../../lib/fairGame";

describe("fair game (wave 1, F11)", () => {
  it("raises a full game's guest limit by 30, up to the game server's ceiling", () => {
    expect(raisedCap(60)).toBe(90);
    expect(raisedCap(0)).toBe(31);
    expect(raisedCap(MAX_GUEST_CAP - 10)).toBe(MAX_GUEST_CAP);
  });

  it("names a player who may be a bot in the teacher's report, never on the class screen", () => {
    for (const file of ["HostScreen", "FairGameNotices"]) {
      expect(readFileSync(`src/components/live/${file}.tsx`, "utf8")).not.toMatch(/suspected/i);
    }
    expect(readFileSync("src/app/teacher/games/[gameId]/page.tsx", "utf8")).toContain("suspected bot)");
  });

  it("sums up a game's fair play in one line", () => {
    expect(fairPlayLine(undefined)).toBe("No suspected bots");
    expect(fairPlayLine({ flaggedPlayers: 0, suspectedBots: 0, players: [] })).toBe("No suspected bots");
    const one = { name: "Sam", guest: true, flags: 1, suspected: false };
    expect(fairPlayLine({ flaggedPlayers: 1, suspectedBots: 0, players: [one] })).toBe("1 player flagged");
    expect(fairPlayLine({ flaggedPlayers: 3, suspectedBots: 1, players: [one] })).toBe("3 players flagged, 1 suspected bot");
    expect(fairPlayLine({ flaggedPlayers: 3, suspectedBots: 2, players: [one] })).toBe("3 players flagged, 2 suspected bots");
  });

  it("notes guests held back after a burst, and what the teacher did with them", () => {
    const base = { flaggedPlayers: 0, suspectedBots: 0, players: [] };
    expect(heldGuestsLine(undefined)).toBeNull();
    expect(heldGuestsLine(base)).toBeNull();
    expect(heldGuestsLine({ ...base, heldGuests: 0, heldAdmitted: 0, heldRemoved: 0 })).toBeNull();
    expect(heldGuestsLine({ ...base, heldGuests: 10, heldAdmitted: 5, heldRemoved: 5 }))
      .toBe("10 guests held back: 5 let in, 5 removed");
    expect(heldGuestsLine({ ...base, heldGuests: 5, heldAdmitted: 5, heldRemoved: 0 })).toBe("5 guests held back: 5 let in");
    expect(heldGuestsLine({ ...base, heldGuests: 7, heldAdmitted: 0, heldRemoved: 5 }))
      .toBe("7 guests held back: 5 removed, 2 never let in");
    expect(heldGuestsLine({ ...base, heldGuests: 1 })).toBe("1 guest held back: 1 never let in");
  });
});
