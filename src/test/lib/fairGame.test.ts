import { describe, expect, it } from "vitest";
import { fairPlayLine, MAX_GUEST_CAP, raisedCap } from "../../lib/fairGame";

describe("fair game (wave 1, F11)", () => {
  it("raises a full game's guest limit by 30, up to the game server's ceiling", () => {
    expect(raisedCap(60)).toBe(90);
    expect(raisedCap(0)).toBe(31);
    expect(raisedCap(MAX_GUEST_CAP - 10)).toBe(MAX_GUEST_CAP);
  });

  it("sums up a game's fair play in one line", () => {
    expect(fairPlayLine(undefined)).toBe("No suspected bots");
    expect(fairPlayLine({ flaggedPlayers: 0, suspectedBots: 0, players: [] })).toBe("No suspected bots");
    const one = { name: "Sam", guest: true, flags: 1, suspected: false };
    expect(fairPlayLine({ flaggedPlayers: 1, suspectedBots: 0, players: [one] })).toBe("1 player flagged");
    expect(fairPlayLine({ flaggedPlayers: 3, suspectedBots: 1, players: [one] })).toBe("3 players flagged, 1 suspected bot");
    expect(fairPlayLine({ flaggedPlayers: 3, suspectedBots: 2, players: [one] })).toBe("3 players flagged, 2 suspected bots");
  });
});
