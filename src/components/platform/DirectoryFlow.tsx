"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function DirectoryFlow({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    let disposed = false;
    let stop = () => {};
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([{ gsap }, { ScrollTrigger }]) => {
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        for (const row of node.querySelectorAll(".tp-directory-entry")) {
          // Only the contents move. The hit area and native scrolling stay stable.
          gsap.timeline({ scrollTrigger: { trigger: row, start: "top bottom", end: "bottom top", scrub: .42 } })
            .fromTo(row.children, { x: 24, y: 6, opacity: .74 }, { x: 0, y: 0, opacity: 1, duration: .24, ease: "sine.out" })
            .to(row.children, { x: 0, duration: .52 })
            .to(row.children, { x: -12, y: -3, opacity: .83, duration: .24, ease: "sine.in" });
        }
      });
      media.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const rail = node.querySelector<HTMLElement>(".tp-directory-rail");
        if (!rail) return;
        for (const option of rail.querySelectorAll(".tp-category-option")) {
          gsap.timeline({ scrollTrigger: { trigger: option, scroller: rail, start: "top bottom", end: "bottom top", scrub: .4 } })
            .fromTo(option.children, { x: -12, opacity: .7 }, { x: 0, opacity: 1, duration: .26, ease: "sine.out" })
            .to(option.children, { x: 0, duration: .48 })
            .to(option.children, { x: 9, opacity: .84, duration: .26, ease: "sine.in" });
        }
      });
      stop = () => media.revert();
    });
    return () => { disposed = true; stop(); };
  }, []);
  return <section className="directory-flow grid gap-8 px-[var(--page-gutter)] pt-8 pb-14 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-12" ref={root}>{children}</section>;
}
