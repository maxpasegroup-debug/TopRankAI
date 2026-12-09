"use client";

import Link from "next/link";
import { EvaCompanion } from "@/components/eva/eva-companion";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon, type IconName } from "../Icon";
import { Logo } from "../Logo";
import { ThemeCycle } from "../ThemeCycle";
import { logoutUser } from "@/server/actions/auth";
import { WorkspaceExamPicker } from "./WorkspaceExamPicker";
import { WorkspaceSearch } from "./WorkspaceSearch";
import { WorkspaceFlow } from "./WorkspaceFlow";

export type ShellExam = { code: string; label: string; level: string };

function SignOutButton() {
  const { pending } = useFormStatus();
  return (
    <button
      className="tp-side-link"
      type="submit"
      disabled={pending}
      aria-busy={pending}
      style={{
        width: "100%",
        border: 0,
        background: "transparent",
        cursor: pending ? "wait" : "pointer",
      }}
    >
      <Icon name="logout" />
      <span>{pending ? "Signing out…" : "Sign out"}</span>
    </button>
  );
}

const navGroups: {
  label: string;
  items: { href: string; label: string; icon: IconName; exact?: boolean }[];
}[] = [
  {
    label: "Prepare",
    items: [
      { href: "/app", label: "Dashboard", icon: "compass", exact: true },
      { href: "/app/daily", label: "Daily exams", icon: "play" },
      { href: "/app/practice", label: "Custom tests", icon: "target" },
      { href: "/app/learn", label: "Learning centre", icon: "book" },
      { href: "/app/planner", label: "Planner", icon: "layers" },
    ],
  },
  {
    label: "Progress",
    items: [
      { href: "/app/analytics", label: "Analytics", icon: "chart" },
      { href: "/app/reports/weekly", label: "Report card", icon: "pulse" },
      { href: "/app/reports/revision", label: "Revision sheet", icon: "pen" },
      { href: "/app/calendar", label: "Calendar", icon: "calendar" },
      { href: "/app/achievements", label: "Achievements", icon: "trophy" },
    ],
  },
  {
    label: "Account",
    items: [
      { href: "/app/notifications", label: "Notifications", icon: "bell" },
      {
        href: "/app/subscriptions",
        label: "Wallet and subscriptions",
        icon: "wallet",
      },
      { href: "/app/profile", label: "Profile", icon: "user" },
      { href: "/app/exams", label: "My exams", icon: "target" },
    ],
  },
];

export type AppShellProps = {
  user: { name: string; email: string; avatarUrl: string | null };
  exams: ShellExam[];
  activeCode: string | null;
  unread: number;
  pro?: boolean;
  planName?: string | null;
  children: React.ReactNode;
};

const mentorPrompts: Record<string, string> = {
  "/app/planner": "Start with the revisions due today. Then choose one syllabus topic for the time you have left.",
  "/app/analytics": "Read accuracy alongside the number of questions answered. A single paper is only a starting point.",
  "/app/daily": "Choose your exam and review the paper length and marking rules before starting the timer.",
  "/app/practice": "Choose a subject you want to improve and build a focused practice set.",
  "/app/learn": "Open a subject and pick one topic. Read its syllabus and test yourself before marking it complete.",
  "/app/calendar": "Use the next verified exam date to decide how many study sessions you can fit in.",
  "/app/reports/weekly": "Compare this week’s completed papers, accuracy and study time before planning the next week.",
  "/app/reports/revision": "Try each missed question again before reading the solution.",
  "/app/achievements": "Open a milestone to check what you have completed and what it takes to earn the next one.",
  "/app/exams": "Choose the exams and papers you want to study. Select an active exam to set your workspace.",
  "/app/profile": "Keep your contact details and study preferences up to date here.",
  "/app/subscriptions": "Review your monthly credits and renewal terms. You can add credit packs to an active plan.",
  "/app/notifications": "Open an update to go to the paper, revision or account change it refers to.",
};

export function AppShell({
  user,
  exams,
  activeCode,
  unread,
  pro,
  planName,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div
      className="tp-app tp-student-workspace"
      data-page={pathname.split("/")[2] ?? "dashboard"}
    >
      {open ? (
        <div
          className="tp-sidebar-scrim"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      ) : null}
      <aside
        className="tp-sidebar"
        data-open={open}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            menuTrigger.current?.focus();
          }
        }}
      >
        <button
          type="button"
          className="tp-sidebar-close"
          aria-label="Close workspace menu"
          onClick={() => {
            setOpen(false);
            menuTrigger.current?.focus();
          }}
        >
          <Icon name="x" size={18} />
        </button>
        <Link
          className="tp-brand"
          href="/app"
          aria-label="TopRank AI workspace"
        >
          <Logo />
        </Link>

        <nav className="tp-side-nav" aria-label="Workspace">
          {navGroups.slice(0, 2).map((group) => (
            <div key={group.label}>
              <div className="tp-side-label">{group.label}</div>
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  className="tp-side-link"
                  href={item.href}
                  data-active={isActive(item.href, item.exact)}
                  aria-current={
                    isActive(item.href, item.exact) ? "page" : undefined
                  }
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span>
                  {item.href === "/app/notifications" && unread > 0 ? (
                    <span className="tp-count">
                      {unread > 99 ? "99+" : unread}
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <nav className="tp-side-account" aria-label="Account">
          <div className="tp-side-label">Account</div>
          {navGroups[2].items.map((item) => (
            <Link
              key={item.href}
              className="tp-side-link"
              href={item.href}
              data-active={isActive(item.href, item.exact)}
              aria-current={
                isActive(item.href, item.exact) ? "page" : undefined
              }
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.href === "/app/notifications" && unread > 0 ? (
                <span className="tp-count">{unread > 99 ? "99+" : unread}</span>
              ) : null}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="tp-main">
        <div className="tp-topbar">
          <button
            type="button"
            ref={menuTrigger}
            className="tp-menu-btn tp-mobile-bar"
            aria-expanded={open}
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <WorkspaceSearch
            key={pathname}
            pages={navGroups.flatMap((group) => group.items)}
          />
          <div className="tp-topbar-actions">
            <Link
              className="tp-theme"
              href="/app/subscriptions"
              aria-label="Wallet, plans and credits"
              title="Wallet"
            >
              <Icon name="wallet" />
            </Link>
            <Link
              className="tp-theme"
              href="/app/notifications"
              aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}
              style={{ position: "relative" }}
            >
              <Icon name="bell" />
              {unread > 0 ? (
                <span
                  style={{
                    position: "absolute",
                    top: -1,
                    right: -1,
                    minWidth: 16,
                    height: 16,
                    padding: "0 4px",
                    borderRadius: 999,
                    background: "var(--tp-accent)",
                    color: "#fff",
                    fontSize: 10,
                    fontWeight: 700,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  {unread > 9 ? "9+" : unread}
                </span>
              ) : null}
            </Link>
            <ThemeCycle />
            <details
              className="ws-profile"
              key={pathname}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.currentTarget.open = false;
                  e.currentTarget.querySelector("summary")?.focus();
                }
              }}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget))
                  e.currentTarget.open = false;
              }}
            >
              <summary className="tp-theme" aria-label="Profile menu">
                {user.avatarUrl && user.avatarUrl !== failedAvatar ? (
                  <img className="ws-profile-photo" src={user.avatarUrl} alt="" onError={() => setFailedAvatar(user.avatarUrl ?? null)} />
                ) : initials}
              </summary>
              <div className="ws-profile-menu">
                <Link href="/app/profile">View profile</Link>{" "}
                <div className="tp-side-foot">
                  <div
                    className="tp-row tp-gap-8"
                    style={{ padding: "0 8px 12px" }}
                  >
                    <div className="tp-grow" style={{ minWidth: 0 }}>
                      <div
                        className="tp-small tp-row tp-gap-8"
                        style={{ fontWeight: 650 }}
                      >
                        <span
                          style={{
                            minWidth: 0,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {user.name}
                        </span>
                        {pro ? (
                          <span
                            className="tp-pro-badge"
                            style={{
                              flexShrink: 0,
                              padding: "4px 8px",
                              fontSize: 9.5,
                            }}
                          >
                            <Icon name="crown" size={11} /> {planName ?? "Pro"}
                          </span>
                        ) : null}
                      </div>
                      <div
                        className="tp-xs tp-faint"
                        style={{
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {user.email}
                      </div>
                    </div>
                  </div>
                  <form action={logoutUser}>
                    <SignOutButton />
                  </form>
                </div>
              </div>
            </details>
          </div>
        </div>

        <main className="tp-page" id="main">
          {[
            "/app",
            "/app/exams",
            "/app/learn",
            "/app/analytics",
            "/app/planner",
            "/app/practice",
            "/app/calendar",
            "/app/reports/weekly",
            "/app/reports/revision",
          ].includes(pathname) && (pro || pathname !== "/app") && (
            <WorkspaceExamPicker exams={exams} activeCode={activeCode} />
          )}
          {mentorPrompts[pathname] && <aside className="tp-mentor-tip" aria-label="EVA’s guidance">
            <EvaCompanion compact context={{ phase: "welcome", sectionKey: pathname }} />
            <div><strong>EVA’s tip</strong><p>{mentorPrompts[pathname]}</p></div>
          </aside>}
          {["/app/planner", "/app/daily", "/app/analytics"].includes(pathname)
            ? <WorkspaceFlow key={pathname}>{children}</WorkspaceFlow>
            : children}
        </main>
      </div>
      <nav className="tp-mobile-dock" aria-label="Quick navigation">
        {[
          { href: "/app", label: "Today", icon: "compass" as const },
          { href: "/app/daily", label: "Papers", icon: "pen" as const },
          { href: "/app/learn", label: "Learn", icon: "book" as const },
          { href: "/app/planner", label: "Planner", icon: "calendar" as const },
        ].map((item) => (
          <Link
            key={item.href}
            href={item.href}
            data-active={isActive(item.href, item.href === "/app")}
            aria-current={
              isActive(item.href, item.href === "/app") ? "page" : undefined
            }
          >
            <Icon name={item.icon} size={21} />
            <span>{item.label}</span>
          </Link>
        ))}
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label="More workspace pages"
          aria-expanded={open}
        >
          <Icon name="menu" size={21} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
