"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import { Logo } from "./Logo";
import { ThemeCycle } from "./ThemeCycle";
import { observeViewerSession, signedInDestination } from "./session-navigation";

const links = [
  { href: "/exams", label: "Exams" },
  { href: "/exam-dates", label: "Exam dates" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = header.current;
    if (!el?.parentElement) return;
    const container = el.parentElement;
    const measure = () => container.style.setProperty("--site-chrome-height", el.offsetHeight + "px");
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(el);
    return () => { observer.disconnect(); container.style.removeProperty("--site-chrome-height"); };
  }, []);

  useEffect(() => {
    // A reset link remains usable even when another browser tab has a session.
    if (pathname === "/reset-password") return;
    return observeViewerSession(viewer => {
      if (viewer) window.location.replace(signedInDestination(viewer, pathname));
    }, { window, document, fetch });
  }, [pathname]);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header ref={header} className="tp-site-header" onKeyDown={event => { if (event.key === "Escape" && open) { setOpen(false); menuButton.current?.focus(); } }}>
      <div className="tp-header-inner">
        <Link className="tp-brand" href="/" aria-label="TopRank AI home">
          <Logo />
        </Link>

        <nav className="tp-public-nav" aria-label="Main">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="tp-nav-link"
              aria-current={isActive(link.href) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="tp-header-actions">
          <ThemeCycle />
          <Link className="tp-btn tp-btn-ghost tp-btn-sm hidden min-[641px]:inline-flex" href="/login">Sign in</Link>
          <Link className="tp-btn tp-btn-sm hidden min-[641px]:inline-flex" href="/register">Start preparing</Link>
          <button
            type="button"
            className="tp-menu-btn"
            ref={menuButton}
            aria-expanded={open}
            aria-controls="tp-mobile-nav"
            aria-label="Toggle navigation"
            onClick={() => setOpen((value) => !value)}
          >
            <Icon name={open ? "x" : "menu"} />
          </button>
        </div>
      </div>

      <div className="mx-auto w-full max-w-page px-[clamp(18px,4vw,34px)] min-[901px]:hidden">
        <nav
          className={`${open ? "flex" : "hidden"} flex-col gap-1 border-t border-line pb-5 pt-3`}
          id="tp-mobile-nav"
          data-open={open}
          aria-label="Mobile"
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="tp-nav-link rounded-sm px-3.5 py-3 font-semibold text-muted hover:bg-surface-3 hover:text-ink"
              onClick={() => setOpen(false)}
              aria-current={isActive(link.href) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
          <Link className="rounded-sm px-3.5 py-3 font-semibold text-muted hover:bg-surface-3 hover:text-ink" href="/login">Sign in</Link>
          <Link className="rounded-sm px-3.5 py-3 font-semibold text-muted hover:bg-surface-3 hover:text-ink" href="/register">Create account</Link>
        </nav>
      </div>
    </header>
  );
}
