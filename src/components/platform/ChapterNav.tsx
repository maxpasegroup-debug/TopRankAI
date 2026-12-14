"use client";

import { useEffect, useRef, useState } from "react";

type Chapter = { id: string; label: string };

export function ChapterNav({ chapters, label }: { chapters: Chapter[]; label: string }) {
  const [active, setActive] = useState(chapters[0]?.id);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const sections = chapters.map(({ id }) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const bar = nav.current;
    if (!sections.length || !bar) return;
    const header = document.querySelector<HTMLElement>(".tp-site-header");
    let observer: IntersectionObserver | undefined;
    let previousMargin = "";
    const watchChapters = () => {
      const sticky = getComputedStyle(bar).position === "sticky";
      const chromeHeight = (header?.offsetHeight ?? 0) + (sticky ? bar.offsetHeight : 0);
      const viewport = document.documentElement.clientHeight;
      const anchorOffset = parseFloat(getComputedStyle(sections[0]).scrollMarginTop) || 0;
      const readingEdge = Math.min(viewport, Math.max(chromeHeight + 72, anchorOffset + 1));
      // Keep earlier chapters inside the observation area, including after an anchor jump.
      const margin = document.documentElement.scrollHeight + "px 0px " + (readingEdge - viewport) + "px 0px";
      if (margin === previousMargin) return;
      previousMargin = margin;
      observer?.disconnect();
      const crossed = new Set<Element>();
      observer = new IntersectionObserver((entries, source) => {
        if (source !== observer) return;
        for (const entry of entries) {
          if (entry.isIntersecting) crossed.add(entry.target);
          else crossed.delete(entry.target);
        }
        const current = sections.reduce((last, section) => crossed.has(section) ? section : last, sections[0]);
        setActive(current.id);
      }, { rootMargin: margin });
      for (const section of sections) observer.observe(section);
    };
    watchChapters();
    const resize = new ResizeObserver(watchChapters);
    resize.observe(bar);
    resize.observe(document.body);
    if (header) resize.observe(header);
    window.addEventListener("resize", watchChapters);
    return () => {
      resize.disconnect();
      observer?.disconnect();
      observer = undefined;
      window.removeEventListener("resize", watchChapters);
    };
  }, [chapters]);
  return <nav className="chapter-nav" aria-label={label} ref={nav}>
    {chapters.map(({ id, label }) => <a key={id} href={"#" + id} aria-current={active === id ? "location" : undefined}>{label}</a>)}
  </nav>;
}
