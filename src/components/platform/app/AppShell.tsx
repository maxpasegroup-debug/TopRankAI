"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Icon, type IconName } from "../Icon";
import { Logo } from "../Logo";
import { ThemeCycle } from "../ThemeCycle";
import { logoutUser } from "@/server/actions/auth";
import { setActiveExam } from "@/server/actions/platform";
import { WorkspaceSearch } from "./WorkspaceSearch";
import { toast } from "../AppToaster";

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
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  function isActive(href: string, exact?: boolean) {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function switchExam(code: string) {
    if (code === activeCode) return;
    startTransition(async () => {
      const result = await setActiveExam(code);
      if (!result.ok) toast.error(result.message);
    });
  }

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

        <div className="ws-exams">
          <span className="tp-side-label">Active exam</span>
          {exams.length > 0 ? (
            <label className="tp-exam-switch" title="Active exam">
              <Icon name="target" size={15} />
              <span className="tp-sr">Active exam</span>
              <select
                value={activeCode ?? exams[0]?.code ?? ""}
                onChange={(event) => switchExam(event.target.value)}
                disabled={pending}
              >
                {exams.map((exam) => (
                  <option key={exam.code} value={exam.code}>
                    {exam.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <Link className="tp-btn tp-btn-sm tp-btn-soft" href="/app/exams">
              Add an exam
            </Link>
          )}
        </div>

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
                {initials}
              </summary>
              <div className="ws-profile-menu">
                <Link href="/app/profile">View profile</Link>{" "}
                <div className="tp-side-foot">
                  <div
                    className="tp-row tp-gap-8"
                    style={{ padding: "0 8px 12px" }}
                  >
                    <span
                      className="tp-avatar"
                      style={{ width: 36, height: 36, fontSize: 14 }}
                    >
                      {user.avatarUrl ? (
                        <img src={user.avatarUrl} alt="" />
                      ) : (
                        initials || "T"
                      )}
                    </span>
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
                <ThemeCycle className="tp-theme" />
              </div>
            </details>
          </div>
        </div>

        <main className="tp-page" id="main">
          {children}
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
