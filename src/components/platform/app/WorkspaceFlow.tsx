"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animateFlowRow } from "../animateFlowRow";

const rowSelector = [
  ".studio-row", ".studio-dream-grid > article", ".tp-goal", ".tp-list-item", "tbody tr", ".tp-stat", ".tp-card > h3",
  ".tp-card > .tp-row-between", ".tp-activity-row", ".tp-bars", ".tp-meter",
].join(",");

export function WorkspaceFlow({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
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
        const timelines = new Map<Element, gsap.Context>();
        let refreshFrame = 0;
        function refresh() {
          cancelAnimationFrame(refreshFrame);
          refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
        }
        function sync() {
          for (const [row, context] of timelines) {
            if (!node!.contains(row)) { context.revert(); timelines.delete(row); }
          }
          for (const row of node!.querySelectorAll<HTMLElement>(rowSelector)) {
            if (timelines.has(row)) continue;
            timelines.set(row, gsap.context(() => {
              if (row.matches(".tp-bars, .tp-meter")) {
                gsap.fromTo(row.children, row.matches(".tp-bars") ? { scaleY: .24 } : { scaleX: .24 }, {
                  scaleX: 1, scaleY: 1, transformOrigin: row.matches(".tp-bars") ? "bottom" : "left",
                  stagger: .024, ease: "sine.out",
                  scrollTrigger: { trigger: row, start: "top 98%", end: "top 66%", scrub: .42 },
                });
              } else {
                const targets = row.childElementCount ? Array.from(row.children) : [row];
                animateFlowRow(gsap, row, targets, row.matches("tr") ? 0 : 12);
              }
            }));
          }
        }
        sync();
        const observer = new MutationObserver(sync);
        observer.observe(node, { childList: true, subtree: true });
        const size = new ResizeObserver(refresh);
        size.observe(node);
        return () => {
          observer.disconnect(); size.disconnect(); cancelAnimationFrame(refreshFrame);
          for (const context of timelines.values()) context.revert();
        };
      });
      stop = () => media.revert();
    });
    return () => { disposed = true; stop(); };
  }, []);
  return <div className="workspace-flow" ref={root}>{children}</div>;
}
