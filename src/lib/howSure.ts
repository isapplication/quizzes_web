import { english, type Say } from "./say";

/**
 * "How sure are we?": a Team game on phones where each team climbs a mountain by how sure it was and whether it was
 * right. The game server decides every call and every step (libs/scoring/HowSure.java); this file reads its fields and
 * turns them into words, so the classroom screen and the phones say the same thing.
 */

export const LEVELS = ["MAYBE", "YES", "TOTALLY"] as const;
export type Level = (typeof LEVELS)[number];

/** The mountains and talk times a teacher can choose (HowSure.SUMMITS and HowSure.TALK_SECONDS), and the first chosen. */
export const SUMMITS = [10, 15, 20] as const;
export const DEFAULT_SUMMIT = 15;
export const TALK_SECONDS = [30, 60, 120] as const;
export const DEFAULT_TALK = 60;

/** What each level wins when the team is right and loses when it is wrong. A Maybe never loses. */
export const STAKES: Record<Level, { win: number; lose: number }> = {
  MAYBE: { win: 1, lose: 0 }, YES: { win: 2, lose: 1 }, TOTALLY: { win: 3, lose: 3 },
};

export function levelName(level: Level, say: Say = english): string {
  return level === "MAYBE" ? say("Maybe") : level === "YES" ? say("Yes") : say("Totally");
}

export function stakesText(level: Level, say: Say = english): string {
  const { win, lose } = STAKES[level];
  if (lose === 0) return say("+{win} step if right, nothing lost if wrong", { win });
  return say("+{win} steps if right, −{lose} if wrong", { win, lose });
}

export function readLevel(value: unknown): Level | null {
  return typeof value === "string" && (LEVELS as readonly string[]).includes(value) ? (value as Level) : null;
}

/** One team on the mountain. */
export interface ClimbTeam { team: number; name: string; pos: number }

/** One team's call on the question that just closed. */
export interface Call {
  team: number;
  name: string;
  status: "ANSWERED" | "TIED" | "NONE";
  choice: number;
  level: Level | null;
  right: boolean;
  pass: boolean;
  split: boolean;
  delta: number;
  from: number;
  to: number;
  counts: number[];
  voters: number;
  members: number;
}

/** The game server's `climb` field on state, closed, result, joined, podium and final. */
export interface Climb {
  summit: number;
  start: number;
  teams: ClimbTeam[];
  reached: boolean;
  /** The question that just closed moved teams (false in the lobby, after a rejoin, for a poll or a slide). */
  scored: boolean;
  calls: Call[];
}

const num = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export function parseClimb(raw: unknown): Climb | null {
  if (!raw || typeof raw !== "object") return null;
  // The server sends the numbers of the teams on the summit (none: an empty list); this reads it as yes or no.
  const c = raw as Record<string, unknown>;
  if (typeof c.summit !== "number" || !Array.isArray(c.teams)) return null;
  return {
    summit: c.summit, start: num(c.start, 2), reached: Array.isArray(c.reached) ? c.reached.length > 0 : c.reached === true, scored: c.scored === true,
    teams: arr(c.teams).map((t) => {
      const r = t as Record<string, unknown>;
      return { team: num(r.team), name: String(r.name ?? ""), pos: num(r.pos) };
    }),
    calls: arr(c.calls).map((x) => {
      const r = x as Record<string, unknown>;
      return {
        team: num(r.team), name: String(r.name ?? ""), status: (r.status as Call["status"]) ?? "NONE", choice: num(r.choice, -1),
        level: readLevel(r.level), right: r.right === true, pass: r.pass === true, split: r.split === true, delta: num(r.delta),
        from: num(r.from), to: num(r.to), counts: arr(r.counts).map((n) => num(n)), voters: num(r.voters), members: num(r.members),
      };
    }),
  };
}

/** A team's place on the mountain, 0 to 100, for drawing the marker. */
export function heightPercent(pos: number, summit: number): number {
  return summit <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((pos / summit) * 100)));
}

/** What happened to a team on a question, in one sentence. Colour and height are never the only cue. */
export function moveText(call: Call, say: Say = english): string {
  if (call.pass) {
    return call.status === "TIED" ? say("{team} could not agree, so it passed and stays on step {to}", { team: call.name, to: call.to })
      : say("{team} did not answer, so it stays on step {to}", { team: call.name, to: call.to });
  }
  const level = call.level ? levelName(call.level, say) : "";
  if (call.right) return say("{team} said {level} and was right: up {n} to step {to}", { team: call.name, level, n: call.delta, to: call.to });
  if (call.delta === 0) return say("{team} said {level} and was wrong: no step lost, still on step {to}", { team: call.name, level, to: call.to });
  return say("{team} said {level} and was wrong: down {n} to step {to}", { team: call.name, level, n: Math.abs(call.delta), to: call.to });
}

/** The place on the mountain, in words. */
export function stepText(pos: number, summit: number, say: Say = english): string {
  return pos >= summit ? say("at the summit") : say("step {pos} of {summit}", { pos, summit });
}

/** The line above the voting: how the team's votes stand. */
export function votedText(voted: number, members: number, say: Say = english): string {
  return say("{voted} of {members} have voted", { voted, members });
}

export function readyText(ready: number, members: number, say: Say = english): string {
  return say("{ready} of {members} have said how sure", { ready, members });
}

/** The setup's "this many questions can move a team" line. */
export function movingText(playable: number, say: Say = english): string {
  return playable === 0 ? say("None of this quiz's questions can move a team: add one-answer questions")
    : say(playable === 1 ? "{n} question can move a team" : "{n} questions can move a team", { n: playable });
}

/** The phone's state of a vote, from the server's `howSure` message. */
export interface PlayerVote {
  counts: number[];
  voted: number;
  members: number;
  ready: number;
  extended: boolean;
  tied: boolean;
  closesAt: number;
  mine: number;
  level: Level | null;
}

export function parseVote(raw: unknown): PlayerVote | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  return {
    counts: arr(m.counts).map((n) => num(n)), voted: num(m.voted), members: num(m.members), ready: num(m.ready),
    extended: m.extended === true, tied: m.tied === true, closesAt: num(m.closesAt), mine: num(m.mine, -1), level: readLevel(m.level),
  };
}

/** The classroom screen's view of one team's voting. */
export interface HostProgress { team: number; name: string; members: number; voted: number; ready: number; tied: boolean }
export interface HostVotes { teams: HostProgress[]; extended: boolean; closesAt: number }

export function parseHostVotes(raw: unknown): HostVotes | null {
  if (!raw || typeof raw !== "object") return null;
  const m = raw as Record<string, unknown>;
  return {
    extended: m.extended === true, closesAt: num(m.closesAt),
    teams: arr(m.teams).map((t) => {
      const r = t as Record<string, unknown>;
      return { team: num(r.team), name: String(r.name ?? ""), members: num(r.members), voted: num(r.voted), ready: num(r.ready), tied: r.tied === true };
    }),
  };
}

/** One team's sureness over the game, in the teacher's report. */
export interface TeamCalibration {
  team: number; name: string; maybe: number; yes: number; totally: number;
  right: number; wrong: number; passed: number; sureRight: number; sureWrong: number;
}

/** The stored outcome of a game, as the report holds it: the final climb, each team's calibration and what to teach again. */
export interface ClimbReport {
  climb: Climb;
  calibration: TeamCalibration[];
  /** Question indexes (from 0) where enough teams were sure and wrong. */
  teach: number[];
  splits: number;
}

export function parseClimbReport(raw: unknown): ClimbReport | null {
  const climb = parseClimb(raw);
  if (!climb) return null;
  const r = raw as Record<string, unknown>;
  return {
    climb,
    calibration: arr(r.calibration).map((x) => {
      const c = x as Record<string, unknown>;
      return {
        team: num(c.team), name: String(c.name ?? ""), maybe: num(c.maybe), yes: num(c.yes), totally: num(c.totally),
        right: num(c.right), wrong: num(c.wrong), passed: num(c.passed), sureRight: num(c.sureRight), sureWrong: num(c.sureWrong),
      };
    }),
    teach: arr(r.teach).map((n) => num(n, -1)).filter((n) => n >= 0),
    splits: num(r.splits),
  };
}

/** A team's sureness in one line: how often it was sure, and how often a sure call was wrong. */
export function calibrationText(c: TeamCalibration, say: Say = english): string {
  const calls = c.right + c.wrong;
  if (calls === 0) return say("{name} made no call that moved it", { name: c.name });
  const sure = c.yes + c.totally;
  return say("{name} was sure (Yes or Totally) on {sure} of {calls} calls, and wrong on {wrong} of them", { name: c.name, sure, calls, wrong: c.sureWrong });
}
