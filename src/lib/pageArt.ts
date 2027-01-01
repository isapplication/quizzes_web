import {
  Armchair, BookOpen, Bell, Bot, Building2, CalendarDays, ChartColumn, ChartLine, ClipboardCheck, ClipboardList, Combine, FileSpreadsheet, Flag, Folder,
  Gamepad2, Gauge, GraduationCap, House, Image as ImageIcon, Inbox, KeyRound, Languages, Library, Lightbulb, Link2, ListChecks, Lock, type LucideIcon, Mail,
  MessageCircleQuestion, Activity, Palette, Pencil, Plug, Presentation, Printer, Rocket, Scale, Route, ScanLine, ShieldCheck, Sparkles, Target,
  Trophy, UserCog, UserRound, Users, UsersRound, Zap,
} from "lucide-react";

/** The object standing in a staff page's heading, by address. The first match wins, so the longer addresses come first. */
export const PAGE_ICONS: [RegExp, LucideIcon][] = [
  [/^\/home$/, House],
  [/^\/library\/[^/]+\/worksheet$/, Printer], [/^\/library\/./, BookOpen], [/^\/library$/, Library],
  [/^\/teacher\/quiz\/import-sheet$/, FileSpreadsheet], [/^\/teacher\/quiz\/import$/, Presentation],
  [/^\/teacher\/quiz\/[^/]+\/worksheet$/, Printer], [/^\/teacher\/quiz\/(new|[^/]+\/edit)$/, Pencil], [/^\/teacher\/quiz\//, ListChecks],
  [/^\/teacher\/quizzes$/, ListChecks], [/^\/teacher\/studio/, Sparkles], [/^\/teacher\/quick$/, Zap], [/^\/teacher\/practice-test$/, ClipboardCheck],
  [/^\/teacher\/paper$/, ScanLine], [/^\/teacher\/pictures$/, ImageIcon], [/^\/teacher\/how-to-play$/, Gamepad2],
  [/^\/teacher\/groups$/, UsersRound], [/^\/teacher\/shared\//, Folder], [/^\/teacher\/words/, Languages], [/^\/teacher\/courses\//, Route], [/^\/teacher\/game-consent$/, Target], [/^\/teacher\/student-questions$/, MessageCircleQuestion],
  [/^\/teacher\/assignments\//, ClipboardList], [/^\/teacher\/games\//, Trophy], [/^\/teacher\/assistant$/, Bot], [/^\/teacher\/ideas$/, Lightbulb],
  [/^\/teacher\/reports\/combine$/, Combine], [/^\/teacher\/reports\/compare$/, Scale], [/^\/teacher\/reports\/students\//, UserRound],
  [/^\/teacher\/reports\/roster\/[^/]+\/seating$/, Armchair], [/^\/teacher\/reports\/roster\//, Users], [/^\/teacher\/reports$/, ChartColumn],
  [/^\/admin\/setup$/, Rocket], [/^\/admin\/people/, Users], [/^\/admin\/courses$/, GraduationCap], [/^\/admin\/connected-system$/, Plug],
  [/^\/admin\/integrations$/, Mail], [/^\/admin\/lti$/, Link2], [/^\/admin\/scim$/, UserCog], [/^\/admin\/reports$/, ChartLine],
  [/^\/admin\/standards$/, ListChecks], [/^\/admin\/challenges$/, CalendarDays], [/^(\/admin)?\/houses$/, Flag], [/^\/admin\/arcade-games$/, Gamepad2],
  [/^\/admin\/consent-games$/, Target], [/^\/admin\/live-games$/, Activity], [/^\/admin\/privacy$/, Lock], [/^\/admin\/ai-use$/, Gauge],
  [/^\/admin\/ai$/, KeyRound], [/^\/admin\/brand$/, Palette],
  [/^\/account\/courses$/, GraduationCap], [/^\/account\/notifications$/, Bell], [/^\/account\/password$/, KeyRound],
  [/^\/communication$/, Inbox], [/^\/workspaces$/, Building2], [/^\/lti\/pick$/, ListChecks], [/^\/profile\//, UserRound],
  [/^\/town\//, Building2], [/^\/platform/, ShieldCheck],
];

export function pageIcon(path: string): LucideIcon | null {
  return PAGE_ICONS.find(([address]) => address.test(path))?.[1] ?? null;
}

/** Which character (lib/characters.ts) stands in a student page's heading. */
export function pageCharacter(path: string): number {
  return ({ "/choices": 4, "/account/password": 8, "/write-a-question": 7, "/communication": 7 } as Record<string, number>)[path] ?? 2;
}
