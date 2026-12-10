"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { animateFlowRow } from "../animateFlowRow";

const rowSelector = [
  ".studio-row",
  ".studio-dream-grid > article",
  ".tp-goal",
  ".tp-list-item",
  "tbody tr",
  ".tp-stat",
  ".tp-card > h3",
  ".tp-card > .tp-row-between",
  ".tp-activity-row",
  ".tp-bars",
  ".tp-meter",
].join(",");

export function WorkspaceFlow({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    let disposed = false;
    let stop = () => {};
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(
      ([{ gsap }, { ScrollTrigger }]) => {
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
          const nearby = new IntersectionObserver(
            (entries) => {
              for (const entry of entries) {
                const row = entry.target as HTMLElement;
                if (!entry.isIntersecting || !node!.contains(row)) continue;
                nearby.unobserve(row);
                if (timelines.has(row)) continue;
                timelines.set(
                  row,
                  gsap.context(() => {
                    if (row.matches(".tp-bars, .tp-meter")) {
                      gsap.fromTo(
                        row.children,
                        row.matches(".tp-bars")
                          ? { scaleY: 0.24 }
                          : { scaleX: 0.24 },
                        {
                          scaleX: 1,
                          scaleY: 1,
                          transformOrigin: row.matches(".tp-bars")
                            ? "bottom"
                            : "left",
                          stagger: 0.024,
                          ease: "sine.out",
                          scrollTrigger: {
                            trigger: row,
                            start: "top 98%",
                            end: "top 66%",
                            scrub: 0.42,
                          },
                        },
                      );
                    } else {
                      const targets = row.childElementCount
                        ? Array.from(row.children)
                        : [row];
                      animateFlowRow(
                        gsap,
                        row,
                        targets,
                        row.matches("tr") ? 0 : 12,
                      );
                    }
                  }),
                );
              }
            },
            { rootMargin: "100px" },
          );
          function sync() {
            for (const [row, context] of timelines) {
              if (!node!.contains(row)) {
                context.revert();
                timelines.delete(row);
              }
            }
            node!.querySelectorAll(rowSelector).forEach((row) => {
              if (!timelines.has(row)) nearby.observe(row);
            });
          }
          sync();
          let syncFrame = 0;
          const observer = new MutationObserver((records) => {
            for (const record of records)
              for (const removed of record.removedNodes)
                if (removed instanceof Element) {
                  nearby.unobserve(removed);
                  removed
                    .querySelectorAll(rowSelector)
                    .forEach((el) => nearby.unobserve(el));
                }
            if (
              syncFrame ||
              !records.some((record) =>
                [...record.addedNodes, ...record.removedNodes].some(
                  (entry) =>
                    entry instanceof Element &&
                    (entry.matches(rowSelector) ||
                      entry.querySelector(rowSelector)),
                ),
              )
            )
              return;
            syncFrame = requestAnimationFrame(() => {
              syncFrame = 0;
              sync();
            });
          });
          observer.observe(node, { childList: true, subtree: true });
          const size = new ResizeObserver(refresh);
          size.observe(node);
          return () => {
            nearby.disconnect();
            observer.disconnect();
            cancelAnimationFrame(syncFrame);
            size.disconnect();
            cancelAnimationFrame(refreshFrame);
            for (const context of timelines.values()) context.revert();
          };
        });
        stop = () => media.revert();
      },
    );
    return () => {
      disposed = true;
      stop();
    };
  }, []);
  return (
    <div className="workspace-flow" ref={root}>
      {children}
    </div>
  );
}
