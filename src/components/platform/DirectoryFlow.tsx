"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animateFlowRow } from "./animateFlowRow";
import { withDesktopScrollMotion } from "./desktopScrollMotion";

export function DirectoryFlow({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    return withDesktopScrollMotion((gsap) => {
      for (const row of node.querySelectorAll(".tp-directory-entry")) {
        animateFlowRow(gsap, row, row.children, 24);
      }
      const media = gsap.matchMedia();
      media.add("(min-width: 1024px)", () => {
        const rail = node.querySelector<HTMLElement>(".tp-directory-rail");
        if (!rail) return;
        for (const option of rail.querySelectorAll(".tp-category-option")) {
          gsap.timeline({ scrollTrigger: { trigger: option, scroller: rail, start: "top bottom", end: "bottom top", scrub: .4 } })
            .fromTo(option.children, { x: -12, opacity: .7 }, { x: 0, opacity: 1, duration: .26, ease: "sine.out" })
            .to(option.children, { x: 0, duration: .48 })
            .to(option.children, { x: 9, opacity: .84, duration: .26, ease: "sine.in" });
        }
      });
      return () => media.revert();
    });
  }, []);
  return <section className="directory-flow grid gap-8 px-[var(--page-gutter)] pt-8 pb-14 lg:grid-cols-[230px_minmax(0,1fr)] lg:gap-12" ref={root}>{children}</section>;
}
