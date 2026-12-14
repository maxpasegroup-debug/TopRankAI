"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function StudyMotionSurface({ className, children }: { className: string; children: ReactNode }) {
  const surface = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    let visible = false;
    const sync = () => element.toggleAttribute("data-playing", visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  return <div className={className} ref={surface} aria-hidden="true">{children}</div>;
}
