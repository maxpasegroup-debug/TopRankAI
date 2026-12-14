"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function CalendarStack({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = root.current;
    if (!container || container.children.length < 2) return;
    const sheets = Array.from(container.children) as HTMLElement[];
    const header = document.querySelector(".tp-site-header");
    const headerOffset = () => (header?.getBoundingClientRect().height ?? 0) + 16;
    let disposed = false;
    let cleanup = () => {};

    async function animate() {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        // The wrapper stays in normal flow so the next sheet scrolls over it.
        // Wait until the last row of a tall month can be read before holding it.
        sheets.slice(0, -1).forEach((sheet, index) => {
          const distance = () => Math.round(.92 * Math.min(sheet.offsetHeight, sheets[index + 1].offsetHeight));
          gsap.to(sheet.firstElementChild, {
            y: distance, scale: .946, transformOrigin: "top center", ease: "none",
            scrollTrigger: {
              trigger: sheet,
              start: () => "top " + Math.min(headerOffset(), window.innerHeight - sheet.offsetHeight - 18) + "px",
              end: () => "+=" + distance(),
              scrub: true, invalidateOnRefresh: true,
            },
          });
        });

        // Shift+Tab can return to a row that the following month now covers.
        const showFocused = (event: FocusEvent) => {
          const target = event.target;
          if (!(target instanceof HTMLElement) || !target.matches(":focus-visible")) return;
          const sheet = sheets.find(el => el.contains(target));
          if (!sheet) return;
          const rect = target.getBoundingClientRect();
          if (rect.top < headerOffset() || rect.bottom > (sheet.nextElementSibling?.getBoundingClientRect().top ?? innerHeight)) {
            const translation = Number(gsap.getProperty(sheet.firstElementChild, "y"));
            window.scrollBy({ top: rect.top - translation - headerOffset() - 32, behavior: "instant" });
          }
        };
        container!.addEventListener("focusin", showFocused);
        const resize = new ResizeObserver(() => ScrollTrigger.refresh());
        sheets.forEach(el => resize.observe(el));
        return () => {
          resize.disconnect();
          container!.removeEventListener("focusin", showFocused);
        };
      });
      cleanup = () => media.revert();
    }
    void animate().catch(() => { /* The calendar remains readable without motion. */ });
    return () => { disposed = true; cleanup(); };
  }, [children]);

  return <div ref={root} className="dates-stack">{children}</div>;
}
