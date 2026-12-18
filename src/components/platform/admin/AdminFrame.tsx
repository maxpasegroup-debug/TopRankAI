"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon, type IconName } from "../Icon";
import { MemberDialog } from "./MemberDialog";
import { PasswordSettings } from "../app/PasswordSettings";
import { Logo } from "../Logo";
import { ThemeCycle } from "../ThemeCycle";
import { logoutUser } from "@/server/actions/auth";

const pages: { href: string; label: string; icon: IconName }[] = [
  { href: "/admin", label: "Overview", icon: "chart" },
  { href: "/admin/users", label: "Users", icon: "user" },
  { href: "/admin/feedback", label: "Feedback inbox", icon: "message" },
  { href: "/admin/subscriptions", label: "Subscriptions", icon: "layers" },
  { href: "/admin/finance", label: "Finance", icon: "wallet" },
  { href: "/admin/eva-suggestions", label: "EVA Suggestions", icon: "spark" },
  { href: "/admin/ai", label: "AI usage", icon: "cpu" },
  { href: "/admin/assessments", label: "Assessments", icon: "target" },
  { href: "/admin/brain", label: "Brain Studio", icon: "play" },
  { href: "/admin/rankings", label: "Rankings", icon: "trophy" },
];

export type AdminFrameProps = {
  unreadFeedback: number;
  user: { name: string; email: string; avatarUrl: string | null };
  children: React.ReactNode;
};

export function AdminFrame({ user, unreadFeedback, children }: AdminFrameProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        document.getElementById("admin-menu")?.focus();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  const title =
    pages.find((page) => page.href === pathname)?.label ?? "Administration";
  const initials = user.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div
      className="tp-app tp-admin-workspace"
      data-page={pathname.split("/")[2] ?? "overview"}
    >
      {open ? (
        <div
          className="tp-sidebar-scrim"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      ) : null}
      <aside id="admin-navigation" className="tp-sidebar" data-open={open}>
        <Link
          draggable={false} className="tp-brand"
          href="/admin"
          aria-label="TopRank AI administration"
        >
          <Logo />
        </Link>
        <div
          className="tp-pill tp-pill-brand"
          style={{ margin: "0 10px 14px", width: "fit-content" }}
        >
          Administration
        </div>

        <nav className="tp-side-nav" aria-label="Administration">
          {pages.map((page) => (
            <Link
              key={page.href}
              className="tp-side-link"
              href={page.href}
              data-active={pathname === page.href}
              aria-current={pathname === page.href ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              <Icon name={page.icon} />
              <span>{page.label}</span>
              {page.href === "/admin/feedback" && unreadFeedback > 0 &&
                <span className="admin-feedback-count" aria-label={unreadFeedback + " unread messages"}>{unreadFeedback}</span>}
            </Link>
          ))}
        </nav>

        <div className="tp-side-foot">
          <div className="tp-row tp-gap-8" style={{ padding: "0 8px 12px" }}>
            <span
              className="tp-avatar"
              style={{ width: 36, height: 36, fontSize: 14 }}
            >
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" />
              ) : (
                initials || "A"
              )}
            </span>
            <div className="tp-grow" style={{ minWidth: 0 }}>
              <div
                className="tp-small"
                style={{
                  fontWeight: 650,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {user.name}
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
            <button
              className="tp-side-link"
              type="submit"
              style={{
                width: "100%",
                border: 0,
                background: "transparent",
                cursor: "pointer",
              }}
            >
              <Icon name="logout" />
              <span>Sign out</span>
            </button>
          </form>
        </div>
      </aside>

      <div className="tp-main">
        <div className="tp-topbar">
          <button
            type="button"
            className="tp-menu-btn tp-mobile-bar"
            id="admin-menu"
            aria-controls="admin-navigation"
            aria-expanded={open}
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <span className="tp-topbar-title">{title}</span>
          <div className="tp-topbar-actions"><MemberDialog label="Account" title="Administrator account"><PasswordSettings email={user.email} /></MemberDialog>
            <span className="tp-pill" style={{ whiteSpace: "nowrap" }}>
              <Icon name="shield" size={13} /> Admin
            </span>
            <ThemeCycle className="tp-theme" />
          </div>
        </div>
        <main className="tp-page" id="main">
          {children}
        </main>
      </div>
    </div>
  );
}
