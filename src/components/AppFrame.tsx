"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity, CalendarDays, ChartColumn, ChartLine, ChevronsUpDown, CircleHelp, Flag, Gamepad2, Gauge, GraduationCap, House, Image as ImageIcon, Inbox, KeyRound, Library, Lightbulb, ListChecks, Lock, Mail, Menu,
  FileSpreadsheet, FileText, MessageCircleQuestion, Palette, Pencil, Play, Plug, Plus, Presentation, Rocket, ShieldCheck, Sparkles, Target, Users, UsersRound, X,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Started, startTab } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { isConsoleSession, isIndependent, isSchoolAdmin, isStaff, Me, MeProvider, useMe } from "@/lib/me";
import { closePopoverOf, placeNextTo } from "@/lib/popover";
import { ToyFilter } from "@/components/ui/Toys";
import { Toaster } from "@/components/ui/Toast";
import { announceSignedOutEverywhere, clearTabKey, signInAsSomeoneElse } from "@/lib/tab";
import { SeasonalDecor } from "@/components/theme/SeasonalDecor";
import { SayProvider, useSay } from "@/lib/say";
import { useLocale } from "@/lib/useLocale";
import { LanguagePicker } from "@/components/LanguagePicker";
import { isParentPage } from "@/lib/parents";

/**
 * The frame of every signed-in page. Teachers and admins get a sidebar (an icon rail on tablets, a drawer on phones);
 * students and the platform console get a slim top bar. The school's terms and IS Quiz's links sit at the bottom.
 */
export function AppFrame({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <MeProvider>
      <Shell wide={wide}>{children}</Shell>
    </MeProvider>
  );
}

const ROLE_WORDS: Record<string, string> = {
  STUDENT: "Student", TEACHER: "Teacher", SCHOOL_ADMIN: "School admin", CONTENT_REVIEWER: "Content reviewer", PARENT: "Parent",
  PLATFORM: "Platform team",
};

/** Fired when Communication's unread count may have changed (a message was read). */
export const COMMUNICATION_CHANGED = "quiz:communication-changed";

function Shell({ children, wide }: { children: React.ReactNode; wide: boolean }) {
  const me = useMe();
  // A parent has one page about their child: no inbox, no games, no other school pages (the API refuses them too).
  const isParent = me.role === "PARENT";
  const unread = useUnread(!isConsoleSession(me) && !isParent);
  // Everyone's page speaks the language they chose; only the platform console is in English.
  const path = usePathname() ?? "";
  const translated = !isConsoleSession(me) && !path.startsWith("/platform");
  const { locale } = useLocale({ applyToPage: translated });
  const router = useRouter();
  const lostParent = isParent && !isParentPage(path);
  useEffect(() => {
    if (lostParent) router.replace("/home");
  }, [lostParent, router]);
  const main = <main id="main" className={wide ? "app-main wide" : "app-main"}>{lostParent ? null : children}</main>;

  if (isConsoleSession(me) || !isStaff(me)) {
    return (
      <SayProvider locale={me.role === "STUDENT" || (isParent && translated) ? locale : "en"} staff={isParent}>
        <div className="app-plain" data-for={isConsoleSession(me) || path.startsWith("/platform") ? "platform" : "student"}>
          <ToyFilter />
          <SeasonalDecor />
          <SkipLink />
          {isConsoleSession(me) ? <ConsoleTopBar /> : <PlainTopBar unread={unread} />}
          <ConfirmEmailBanner />
          {main}
          <Footer />
          <Toaster />
        </div>
      </SayProvider>
    );
  }

  return (
    <SayProvider locale={translated ? locale : "en"} staff>
    <div className="app-shell" data-for={/^\/(admin|platform)/.test(path) ? "admin" : "teacher"}>
      <SeasonalDecor />
      <SkipLink />
      <aside className="app-sidebar">
        <SideNav unread={unread} where="sidebar" />
      </aside>
      <div className="app-body">
        <PhoneBar unread={unread} />
        <ConfirmEmailBanner />
        {main}
        <Footer />
      </div>
      <Toaster />
    </div>
    </SayProvider>
  );
}

function SkipLink() {
  const say = useSay();
  return <a className="skip-link" href="#main">{say("Skip to content")}</a>;
}

/** Communication's unread count: on load, and whenever something says it may have changed. */
function useUnread(enabled: boolean): number {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const load = () => api<{ unread: number }>("/api/v1/communication/unread").then((r) => setUnread(r.unread)).catch(() => undefined);
    load();
    window.addEventListener(COMMUNICATION_CHANGED, load);
    return () => window.removeEventListener(COMMUNICATION_CHANGED, load);
  }, [enabled]);
  return unread;
}

type NavItem = { href: string; label: string; icon: LucideIcon; match?: string[] };

function navGroups(me: Me): { label: string; items: NavItem[] }[] {
  const school = !isIndependent(me);
  const admin = isSchoolAdmin(me);
  const teach: NavItem[] = [
    { href: "/home", label: "Home", icon: House, match: ["/home", "/teacher/quiz", "/teacher/games", "/teacher/assignments"] },
    { href: "/library", label: "Library", icon: Library, match: ["/library"] },
    { href: "/teacher/studio", label: "AI Studio", icon: Sparkles },
    { href: "/teacher/reports", label: "Reports", icon: ChartColumn, match: ["/teacher/reports"] },
    { href: "/teacher/student-questions", label: "Student questions", icon: MessageCircleQuestion },
    { href: "/teacher/pictures", label: "Pictures", icon: ImageIcon },
    ...(me.staffGroups ? [{ href: "/teacher/groups", label: "Staff groups", icon: UsersRound }] : []),
    ...(me.school.houses ? [{ href: "/houses", label: "House standings", icon: Flag }] : []),
    { href: "/teacher/how-to-play", label: "Ways to play", icon: Gamepad2 },
    { href: "/teacher/game-consent", label: "Consent games", icon: Target },
  ];
  const schoolItems: NavItem[] = [];
  if (admin && school) schoolItems.push({ href: "/admin/setup", label: "Get started", icon: Rocket });
  if (admin && school) schoolItems.push({ href: "/admin/people", label: "People", icon: Users });
  if (admin || !school) schoolItems.push({ href: "/admin/courses", label: "Grades and courses", icon: GraduationCap });
  if (admin && school) schoolItems.push({ href: "/admin/connected-system", label: "Your school's system", icon: Plug });
  if (admin && school) schoolItems.push({ href: "/admin/integrations", label: "Integrations", icon: Mail });
  if (admin) {
    schoolItems.push(
      { href: "/admin/reports", label: "School reports", icon: ChartLine },
      { href: "/admin/standards", label: "Standards", icon: ListChecks },
      { href: "/admin/challenges", label: "Monthly challenges", icon: CalendarDays },
      ...(school ? [{ href: "/admin/houses", label: "Houses", icon: Flag }] : []),
      { href: "/admin/arcade-games", label: "Arcade games", icon: Gamepad2 },
      { href: "/admin/consent-games", label: "Consent games", icon: Target },
      { href: "/admin/live-games", label: "Live games", icon: Activity },
      { href: "/admin/privacy", label: "Privacy", icon: Lock },
      { href: "/admin/ai-use", label: "AI use", icon: Gauge },
      { href: "/admin/ai", label: "AI settings", icon: KeyRound },
      { href: "/admin/brand", label: "Brand settings", icon: Palette },
    );
  }
  if (me.platformTeam) schoolItems.push({ href: "/platform", label: "Platform console", icon: ShieldCheck, match: ["/platform"] });
  const groups = [{ label: "Teach", items: teach }];
  if (schoolItems.length > 0) groups.push({ label: school ? "School" : "Workspace", items: schoolItems });
  return groups;
}

function isCurrent(path: string, item: NavItem): boolean {
  return (item.match ?? [item.href]).some((m) => path === m || path.startsWith(m + "/"));
}

/** The navigation itself: used in the sidebar (and its tablet rail) and in the phone drawer. */
function SideNav({ unread, where, onNavigate }: { unread: number; where: "sidebar" | "drawer"; onNavigate?: () => void }) {
  const say = useSay();
  const me = useMe();
  const path = usePathname() ?? "";
  const createId = useId();
  return (
    <>
      <Link href="/home" className="sidebar-school" onClick={onNavigate}>
        <SchoolMark me={me} />
        <span className="sidebar-school-text">
          <span className="sidebar-school-name">{me.school.name}</span>
          <span className="sidebar-school-sub">{BRAND.name}</span>
        </span>
      </Link>

      <div className="sidebar-create">
        <button type="button" className="btn btn-primary btn-block" popoverTarget={createId + where} aria-label={say("Create")}>
          <Plus aria-hidden="true" /><span className="nav-text">{say("Create")}</span>
        </button>
        <nav aria-label={say("Create")} id={createId + where} popover="auto" className="popover-panel create-panel">
          <PanelLink href="/teacher/quiz/new" icon={Pencil} onNavigate={onNavigate}>{say("A quiz from scratch")}</PanelLink>
          <PanelLink href="/teacher/studio" icon={Sparkles} onNavigate={onNavigate}>{say("Draft with AI Studio")}</PanelLink>
          {me.stories && <PanelLink href="/teacher/quiz/document" icon={FileText} onNavigate={onNavigate}>{say("A story from a document")}</PanelLink>}
          <PanelLink href="/teacher/quiz/import" icon={Presentation} onNavigate={onNavigate}>{say("Import a slide deck")}</PanelLink>
          <PanelLink href="/teacher/quiz/import-sheet" icon={FileSpreadsheet} onNavigate={onNavigate}>{say("Import questions from a spreadsheet")}</PanelLink>
          <hr />
          <PanelLink href="/library" icon={Library} onNavigate={onNavigate}>{say("Copy from the library")}</PanelLink>
          <PanelLink href="/teacher/ideas" icon={Lightbulb} onNavigate={onNavigate}>{say("Get ideas")}</PanelLink>
        </nav>
      </div>

      <nav aria-label={say("Main")} className="sidebar-nav">
        {navGroups(me).map((group) => (
          <div key={group.label} className="nav-group" role="group" aria-label={say.known(group.label)}>
            <span className="nav-label" aria-hidden="true">{say.known(group.label)}</span>
            {group.items.map((item) => (
              <NavLink key={item.href} item={item} current={isCurrent(path, item)} onNavigate={onNavigate} />
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-foot nav-group">
        <NavLink item={{ href: "/communication", label: "Communication", icon: Inbox }} current={path === "/communication"}
                 onNavigate={onNavigate} count={unread} />
        <NavLink item={{ href: "/help", label: "Help", icon: CircleHelp }} current={path === "/help"} onNavigate={onNavigate} />
        <UserMenu placement="above" variant="sidebar" />
      </div>
    </>
  );
}

function NavLink({ item, current, onNavigate, count = 0 }: { item: NavItem; current: boolean; onNavigate?: () => void; count?: number }) {
  const say = useSay();
  const Icon = item.icon;
  const name = count > 0 ? say("{label}, {n} unread", { label: say.known(item.label), n: count }) : say.known(item.label);
  return (
    <Link href={item.href} className="nav-item" aria-current={current ? "page" : undefined} aria-label={name} title={say.known(item.label)}
          onClick={onNavigate}>
      <Icon aria-hidden="true" />
      <span className="nav-text">{say.known(item.label)}</span>
      {count > 0 && <span className="nav-count" aria-hidden="true">{count}</span>}
    </Link>
  );
}

function PanelLink({ href, icon: Icon, children, onNavigate }: { href: string; icon: LucideIcon; children: React.ReactNode; onNavigate?: () => void }) {
  return (
    <Link href={href} onClick={(e) => { closePopoverOf(e.currentTarget); onNavigate?.(); }}>
      <Icon aria-hidden="true" />{children}
    </Link>
  );
}

function SchoolMark({ me }: { me: Me }) {
  const logo = me.school.brand?.logoUrl;
  if (logo) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="school-mark school-mark-logo" src={logo} alt="" />;
  }
  return <span className="school-mark" aria-hidden="true">{initials(me.school.name)}</span>;
}

/** On phones the sidebar becomes a drawer opened from this bar. */
function PhoneBar({ unread }: { unread: number }) {
  const say = useSay();
  const me = useMe();
  const drawer = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <header className="phone-bar">
      <button type="button" className="btn btn-ghost btn-icon" aria-label={say("Menu")} aria-expanded={open} aria-controls="nav-drawer"
              onClick={() => openDrawer(drawer.current)}>
        <Menu aria-hidden="true" />
      </button>
      <Link href="/home" className="phone-bar-school"><SchoolMark me={me} /><span>{me.school.name}</span></Link>
      <Link href="/communication" className="btn btn-ghost btn-icon icon-count"
            aria-label={unread > 0 ? say("Communication, {unread} unread", { unread }) : say("Communication")}>
        <Inbox aria-hidden="true" />{unread > 0 && <span className="nav-count" aria-hidden="true">{unread}</span>}
      </Link>
      <NavDrawer ref={drawer} unread={unread} onOpenChange={setOpen} />
    </header>
  );
}

/**
 * The phone drawer: a modal <dialog> whose sheet slides on native scroll snap, so a swipe, a tap outside, Esc and
 * the close button all close it (modern-web-guidance: navigation-drawer).
 */
function NavDrawer({ ref, unread, onOpenChange }: {
  ref: React.RefObject<HTMLDialogElement | null>; unread: number; onOpenChange: (open: boolean) => void;
}) {
  const say = useSay();
  const scroller = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    const sheetEl = sheet.current;
    const scrollerEl = scroller.current;
    if (!dialog || !sheetEl || !scrollerEl) return;
    // A hidden or background tab can report a width of 0; keep the threshold a real number.
    const threshold = 1 / Math.max(window.innerWidth, 100);
    const watch = new IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      if (!entry) return;
      if (entry.intersectionRatio < threshold && dialog.open) { dialog.close(); onOpenChange(false); }
      if (entry.intersectionRatio === 1) onOpenChange(true);
    }, { root: dialog, threshold: [threshold, 1] });
    watch.observe(sheetEl);
    const onCancel = (e: Event) => { if (e.cancelable) { e.preventDefault(); closeDrawer(dialog); } };
    const onClick = (e: MouseEvent) => { if (!sheetEl.contains(e.target as Node)) closeDrawer(dialog); };
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("click", onClick);
    // Without scroll-driven animations, the backdrop follows the swipe from script.
    const fade = () => dialog.style.setProperty("--drawer-backdrop", String(1 - scrollerEl.scrollLeft / sheetEl.offsetWidth));
    const scripted = !CSS.supports("animation-timeline: scroll()");
    if (scripted) scrollerEl.addEventListener("scroll", fade);
    return () => {
      watch.disconnect();
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("click", onClick);
      if (scripted) scrollerEl.removeEventListener("scroll", fade);
    };
  }, [ref, onOpenChange]);

  return (
    <dialog ref={ref} id="nav-drawer" className="nav-drawer" aria-label={say("Menu")}>
      <div className="nav-drawer-scroller" ref={scroller}>
        <div className="nav-drawer-sheet app-sidebar-like" ref={sheet}>
          <button type="button" className="btn btn-ghost btn-icon nav-drawer-close" aria-label={say("Close menu")} autoFocus
                  onClick={() => closeDrawer(ref.current)}>
            <X aria-hidden="true" />
          </button>
          <SideNav unread={unread} where="drawer" onNavigate={() => closeDrawer(ref.current)} />
        </div>
      </div>
    </dialog>
  );
}

async function openDrawer(dialog: HTMLDialogElement | null) {
  if (!dialog) return;
  const scroller = dialog.querySelector<HTMLElement>(".nav-drawer-scroller");
  dialog.showModal();
  if (!scroller) return;
  if (!CSS.supports("scroll-initial-target", "nearest")) {
    scroller.scrollTo({ left: scroller.offsetWidth, behavior: "instant" });
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  }
  scroller.scrollTo({ left: 0, behavior: "auto" });
}

function closeDrawer(dialog: HTMLDialogElement | null) {
  const scroller = dialog?.querySelector<HTMLElement>(".nav-drawer-scroller");
  scroller?.scrollTo({ left: scroller.offsetWidth, behavior: "auto" });
}

/** Students and anyone else without the sidebar: the school, "Join a game", Communication and the account menu. */
function PlainTopBar({ unread }: { unread: number }) {
  const say = useSay();
  const me = useMe();
  return (
    <header className="plain-bar">
      <Link href="/home" className="phone-bar-school"><SchoolMark me={me} /><span>{me.school.name}</span></Link>
      <div className="plain-bar-actions">
        {!me.platformTeam && me.role !== "PARENT" && <Link className="btn btn-primary btn-sm" href="/play"><Play aria-hidden="true" />{say("Join a game")}</Link>}
        {me.platformTeam && me.role !== "PARENT" && <Link className="btn btn-sm" href="/platform"><ShieldCheck aria-hidden="true" />{say("Platform console")}</Link>}
        {me.role !== "PARENT" && (
          <Link href="/communication" className="btn btn-ghost btn-icon icon-count"
                aria-label={unread > 0 ? say("Communication, {unread} unread", { unread }) : say("Communication")}>
            <Inbox aria-hidden="true" />{unread > 0 && <span className="nav-count" aria-hidden="true">{unread}</span>}
          </Link>
        )}
        <UserMenu placement="below" variant="bar" />
      </div>
    </header>
  );
}

/**
 * The top bar of a platform console session: no school, so only the console, help and signing out (the Quiz API
 * refuses everything else for this session).
 */
function ConsoleTopBar() {
  const me = useMe();
  return (
    <header className="plain-bar">
      <Link href="/platform" className="phone-bar-school">
        <span className="school-mark" aria-hidden="true"><ShieldCheck /></span><span>{me.school.name}</span>
      </Link>
      <div className="plain-bar-actions">
        <UserMenu placement="below" variant="bar" console />
      </div>
    </header>
  );
}

/** The account menu: who you are, your workspaces, Communication, password, help, and signing out. A native popover. */
function UserMenu({ placement, variant, console = false }: { placement: "above" | "below"; variant: "sidebar" | "bar"; console?: boolean }) {
  const say = useSay();
  const me = useMe();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    const onToggle = (e: Event) => {
      const isOpen = (e as ToggleEvent).newState === "open";
      setOpen(isOpen);
      if (isOpen) {
        window.dispatchEvent(new Event(COMMUNICATION_CHANGED));
        placeNextTo(el, trigger.current, placement);
      }
    };
    el.addEventListener("toggle", onToggle);
    return () => el.removeEventListener("toggle", onToggle);
  }, [placement]);

  const close = () => panel.current?.hidePopover();
  const { locale, setLocale } = useLocale({ applyToPage: false });
  const role = console ? ROLE_WORDS.PLATFORM : `${say.known(ROLE_WORDS[me.role] ?? me.role)} · ${me.school.name}`;

  return (
    <div className={"user-menu user-menu-" + variant}>
      <button ref={trigger} type="button" className="user-menu-button" popoverTarget={id} aria-expanded={open}
              aria-label={say("Account: {name}", { name: me.name })}>
        <span className="user-avatar" aria-hidden="true">{initials(me.name)}</span>
        <span className="user-menu-text">
          <span className="user-name">{me.name}</span>
          {variant === "sidebar" && <span className="user-menu-hint">{say.known(ROLE_WORDS[me.role]) ?? say.known(me.role)}</span>}
        </span>
        <ChevronsUpDown className="user-menu-chevron" aria-hidden="true" />
      </button>
      <div ref={panel} id={id} popover="auto" className={"popover-panel user-menu-panel " + (placement === "above" ? "opens-above" : "opens-below")}>
        <div className="user-menu-who">
          <strong>{me.name}</strong>
          <span className="muted">{say.known(role)}</span>
        </div>
        {!console && me.account && <Workspaces onDone={close} />}
        {!console && <Link href="/home" onClick={close}>{say("Home")}</Link>}
        {!console && me.role !== "PARENT" && <Link href="/communication" onClick={close}>{say("Communication")}</Link>}
        {!console && me.schoolSystemUrl && <a href={me.schoolSystemUrl}>{say("Back to your school's system")}</a>}
        {!console && (me.account || me.signedInWith === "PASSWORD") && (
          <Link href="/account/password" onClick={close}>{say("Change password")}</Link>
        )}
        {!console && me.role === "TEACHER" && (
          <Link href="/account/notifications" onClick={close}>{say("Email notifications")}</Link>
        )}
        <Link href="/help" onClick={close}>{say("Help")}</Link>
        {!console && <LanguagePicker locale={locale} onChange={setLocale} label={say("Language")} />}
        <hr className="user-menu-sep" />
        {!console && (
          <>
            <button type="button" onClick={() => { close(); signInAsSomeoneElse(someoneElsePage(me)); }}>{say("Sign in as someone else")}<span className="user-menu-hint">{say("Opens a new tab. This tab stays signed in as you.")}</span>
            </button>
            <hr className="user-menu-sep" />
          </>
        )}
        <button type="button" onClick={() => signOut(false)}>{say("Sign out")}</button>
        <button type="button" onClick={() => signOut(true)}>{say("Sign out everywhere")}<span className="user-menu-hint">{say("Every person signed in on this browser.")}</span>
        </button>
      </div>
    </div>
  );
}

/** Where another person signs in: the account sign-in for staff, the school's page for its students. */
function someoneElsePage(me: Me): string {
  if (me.account) return "/sign-in";
  if (me.schoolSystemUrl) return me.schoolSystemUrl;
  return me.school.code ? "/s/" + me.school.code : "/sign-in";
}

interface Workspace {
  id: string;
  name: string;
  kind: "SCHOOL" | "INDEPENDENT";
  role: string;
  status: string;
  current: boolean;
}

/**
 * The account's workspaces: choosing one switches this tab to it (other tabs stay where they are). Below them, the
 * way to join or create a school.
 */
function Workspaces({ onDone }: { onDone: () => void }) {
  const say = useSay();
  const me = useMe();
  const [list, setList] = useState<Workspace[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Workspace[]>("/api/v1/workspaces").then(setList).catch((e: unknown) =>
      setError(e instanceof ApiError ? e.message : "IS Quiz could not load your workspaces."));
  }, []);

  async function open(w: Workspace) {
    setError(null);
    try {
      startTab(await api<Started>("/api/v1/workspaces/" + w.id + "/open", { method: "POST" }));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "IS Quiz could not open that workspace.");
    }
  }

  return (
    <div className="user-menu-workspaces" role="group" aria-label={say("Your workspaces")}>
      <span className="user-menu-label">{say("Your workspaces")}</span>
      {/* A menu row, not a page: one line of words, not the cube — a hopping 3D cube is taller than the menu itself. */}
      {!list && !error && <span className="muted user-menu-hint" role="status">{say("Loading…")}</span>}
      {list?.map((w) => (
        <button key={w.id} aria-pressed={w.current} type="button" disabled={w.current || w.status !== "ACTIVE"}
                className={w.current ? "current" : ""} onClick={() => open(w)}>
          <span>{w.kind === "INDEPENDENT" ? say("Personal: {name}", { name: w.name }) : w.name}{w.current ? " " + say("(this tab)") : ""}</span>
          <span className="user-menu-hint">
            {w.kind === "INDEPENDENT" ? say("Your own") : say.known(ROLE_WORDS[w.role]) ?? say.known(w.role)}{w.status === "ACTIVE" ? "" : w.status === "DISABLED" ? " " + say("· switched off") : w.status === "ARCHIVED" ? " " + say("· archived") : " " + say("· paused")}
          </span>
        </button>
      ))}
      {error && <span className="user-menu-hint" role="alert">{say.known(error)}</span>}
      {me.role !== "PARENT" && <Link href="/workspaces" onClick={onDone}>{say("Join or create a school")}</Link>}
      <hr className="user-menu-sep" />
    </div>
  );
}

const BANNER_KEY = "quiz:confirm-email-banner-hidden";

/** Until a teacher or admin confirms their email, a one-line reminder with "Send again"; it can be hidden for this visit. */
function ConfirmEmailBanner() {
  const say = useSay();
  const me = useMe();
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    try { setHidden(sessionStorage.getItem(BANNER_KEY) === "1"); } catch { /* storage blocked: keep showing it */ }
  }, []);
  if (!me.account || me.account.verified || hidden) return null;

  async function resend() {
    setBusy(true);
    try {
      const r = await api<{ message: string }>("/api/v1/account/verify-email/resend", { method: "POST" });
      setSent(r.message);
    } catch (e) {
      setSent(e instanceof ApiError ? e.message : "IS Quiz could not send the email. Please try again later.");
    }
    setBusy(false);
  }

  function hide() {
    setHidden(true);
    try { sessionStorage.setItem(BANNER_KEY, "1"); } catch { /* fine: hidden until the page reloads */ }
  }

  return (
    <div className="confirm-banner" role="status">
      <span>{say.known(sent) ?? (me.mailOn
        ? say.parts("Confirm your email: we sent a link to {email}.", { email: <strong>{me.account.email}</strong> })
        : say.parts("Confirm your email. Emails are switched off on this server, so your link is in {link}.", { link: <Link href="/communication">{say("Communication")}</Link> }))}</span>
      {!sent && me.mailOn && <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={resend}>{say("Send again")}</button>}
      <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label={say("Hide this reminder")} onClick={hide}>
        <X aria-hidden="true" />
      </button>
    </div>
  );
}

function initials(name: string): string {
  const parts = name.replace(/^(Mr|Ms|Mrs|Dr)\.?\s+/i, "").trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

function Footer() {
  const say = useSay();
  const me = useMe();
  const ownBrand = !!me.school.brand?.logoUrl;
  return (
    <footer className="app-footer">
      <span>{say("© {year} {name}. All rights reserved.", { year: BRAND.year, name: BRAND.name })}{ownBrand ? " · " + say("Powered by {name}", { name: BRAND.name }) : ""}</span>
      <nav aria-label={say("Footer")} className="app-footer-links">
        <Link href="/help">{say("Help")}</Link>
        <Link href="/privacy">{say("Privacy")}</Link>
        <Link href="/terms">{say("Terms")}</Link>
        {me.school.brand?.termsUrl && (
          <a href={me.school.brand.termsUrl} target="_blank" rel="noopener">{say("{name} terms", { name: me.school.name })}</a>
        )}
      </nav>
    </footer>
  );
}

/**
 * Signs this tab's person out of IS Quiz (or, everywhere, every person signed in on this browser). Other tabs keep
 * their own people unless it is everywhere. A school's own system keeps its own sign-in.
 */
async function signOut(everywhere: boolean) {
  await api(everywhere ? "/api/v1/auth/logout?everywhere=true" : "/api/v1/auth/logout", { method: "POST" }).catch(() => null);
  clearTabKey();
  if (everywhere) announceSignedOutEverywhere();
  window.location.href = "/";
}
