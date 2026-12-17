"use client";

import Link, { useLinkStatus } from "next/link";

import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon, type IconName } from "../Icon";
import { EVA } from "@/components/eva/eva-companion";
import { Logo } from "../Logo";
import { ThemeCycle } from "../ThemeCycle";
import { logoutUser } from "@/server/actions/auth";

import { UnreadBell } from "./UnreadBell";
import { WorkspaceSearch } from "./WorkspaceSearch";
import { WorkspaceFlow } from "./WorkspaceFlow";
import { WorkspaceGuide } from "./WorkspaceGuide";

export type ShellExam = { code: string; label: string; level: string };

function NavigationHint() {
  const {pending} = useLinkStatus();
  return pending ? <span className="rail-loading" role="status" aria-label="Opening page" /> : null;
}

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

import {
  studentPages,
  studentTools,
  studentDestination,
} from "@/shared/student-navigation";
export type AppShellProps = {
  user: { name: string; email: string; avatarUrl: string | null };
  exams?: ShellExam[];
  activeCode?: string | null;
  unread: number;
  credits: number;
  pro?: boolean;
  planName?: string | null;
  children: React.ReactNode;
  trainingSetup?: React.ReactNode;
  finishWelcomeTourAction?: () => Promise<void>;
};

export function AppShell({
  user,
  credits,
  unread,
  pro,
  planName,
  trainingSetup,
  finishWelcomeTourAction,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const touring = Boolean(finishWelcomeTourAction) || tourOpen;
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const desktopGuide = useRef<HTMLButtonElement>(null);
  const wasReplaying = useRef(false);

  useLayoutEffect(() => {
    if (wasReplaying.current && !tourOpen) {
      const trigger = window.matchMedia("(min-width: 901px)").matches ? desktopGuide : menuTrigger;
      trigger.current?.focus({ preventScroll: true });
    }
    wasReplaying.current = tourOpen;
  }, [tourOpen]);

  function openTour() {
    setOpen(false);
    setTourOpen(true);
  }

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const destination = studentDestination(pathname);
  const sidebar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    const desktop = window.matchMedia("(min-width: 901px)");
    function closeOnDesktop() {
      if (desktop.matches) setOpen(false);
    }
    desktop.addEventListener("change", closeOnDesktop);
    const menu = sidebar.current;
    const trigger = menuTrigger.current;
    const links = menu?.querySelectorAll<HTMLElement>("button, a[href]");
    links?.[0]?.focus();
    function trap(event: KeyboardEvent) {
      if (!links?.length || event.key !== "Tab") return;
      const first = links[0],
        last = links[links.length - 1];
      if (!menu?.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      }
      if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", trap, true);
    return () => {
      root.style.overflow = previousOverflow;
      desktop.removeEventListener("change", closeOnDesktop);
      document.removeEventListener("keydown", trap, true);
      if (!desktop.matches) trigger?.focus({ preventScroll: true });
    };
  }, [open]);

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
        ref={sidebar}
        id="student-menu"
        className="tp-sidebar"
        data-open={open || touring}
        data-touring={touring || undefined}
        role={open ? "dialog" : undefined}
        aria-modal={open || undefined}
        aria-label="Workspace navigation"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            menuTrigger.current?.focus();
          }
        }}
      >
        <div className="studio-rail-inner">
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
            draggable={false} className="tp-brand"
            href="/app"
            prefetch={false}
            aria-label="TopRank AI workspace"
          >
            <Logo />
          </Link>

          <div className="studio-rail-scroll">
            <nav className="tp-side-nav" aria-label="Workspace">
              {studentPages.map((item) => (
                <Link
                  key={item.href}
                  className="tp-side-link"
                  href={item.href}
                  prefetch={false}
                  data-tour-stop={item.href}
                  onClick={() => setOpen(false)}
                  data-active={item.href === destination?.href}
                  aria-current={
                    item.href === destination?.href ? "page" : undefined
                  }
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span><NavigationHint />
                </Link>
              ))}
            </nav>
            <nav className="tp-side-account" aria-label="Workspace help">
              <button type="button" className="tp-side-link workspace-guide-menu" aria-haspopup="dialog" onClick={openTour}>
                <Icon name="compass" /><span>Workspace guide</span>
              </button>
              {studentTools.filter(item => item.href !== "/app/eva").map((item) => (
                <Link
                  key={item.href}
                  className="tp-side-link"
                  href={item.href}
                  prefetch={false}
                  data-tour-stop={item.href}
                  onClick={() => setOpen(false)}
                  data-active={item.href === destination?.href}
                  aria-current={item.href === destination?.href ? "page" : undefined}
                >
                  <Icon name={item.icon} />
                  <span>{item.label}</span><NavigationHint />
                </Link>
              ))}
            </nav>
            <div className="rail-eva-cta" data-tour-stop="/app/eva">
              <span inert aria-hidden="true"><EVA compact state="encouraging" /></span>
              <Link href="/app/eva" prefetch={false} onClick={() => setOpen(false)} aria-current={pathname === "/app/eva" ? "page" : undefined}><strong>Talk to EVA</strong><small>Your training companion</small></Link>
              <Icon name="chevron-right" size={15} />
            </div>
          </div>
        </div>
      </aside>

      <div className="tp-main" inert={open || undefined}>
        <div className="tp-topbar">
          <button
            type="button"
            ref={menuTrigger}
            className="tp-menu-btn tp-mobile-bar"
            aria-expanded={open}
            aria-controls="student-menu"
            aria-label="Open workspace menu"
            onClick={() => setOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <strong className="studio-location">
            {pathname === "/app/assessment" ? "My Assessment" : destination?.label ??
              (pathname === "/app/profile" || pathname.startsWith("/app/profile/")
                ? "Personal details"
                : "Notifications")}
          </strong>
          <WorkspaceSearch
            key={pathname}
            pages={[...studentPages, ...studentTools]}
          />
          <div className="tp-topbar-actions">
            <button ref={desktopGuide} type="button" className="tp-btn tp-btn-ghost tp-btn-sm workspace-guide-button" aria-haspopup="dialog" onClick={openTour}>
              <Icon name="compass" size={17} />Guide
            </button>
            <Link
              className="tp-theme"
              href="/app/subscriptions"
              prefetch={false}
              aria-label="Wallet, plans and credits"
              title="Wallet"
            >
              <Icon name="wallet" />
              <span className="studio-credit">{credits} credits</span>
            </Link>
            <UnreadBell initial={unread} paid={!!pro} />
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
                  <img
                    className="ws-profile-photo"
                    src={user.avatarUrl}
                    alt=""
                    onError={() => setFailedAvatar(user.avatarUrl ?? null)}
                  />
                ) : (
                  initials
                )}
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
          <WorkspaceFlow>{trainingSetup && !pathname.startsWith("/app/settings/") && !["/app", "/app/dream-book", "/app/assessment", "/app/intro", "/app/settings", "/app/subscriptions", "/app/profile/personalization"].includes(pathname) ? trainingSetup : children}</WorkspaceFlow>
        </main>
      </div>
      {touring && <WorkspaceGuide onFinishAction={finishWelcomeTourAction ?? (() => setTourOpen(false))} />}
    </div>
  );
}
