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
    let frame = 0;
    function measure() {
      frame = 0;
      const headerHeight = document.querySelector(".tp-site-header")?.getBoundingClientRect().height ?? 0;
      const threshold = Math.max(headerHeight, bar?.getBoundingClientRect().bottom ?? 0) + 72;
      const current = sections.reduce((last, section) => section.getBoundingClientRect().top <= threshold ? section : last, sections[0]);
      setActive(current.id);
    }
    function schedule() { if (!frame) frame = window.requestAnimationFrame(measure); }
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, [chapters]);
  return <nav className="chapter-nav" aria-label={label} ref={nav}>
    {chapters.map(({ id, label }) => <a key={id} href={"#" + id} aria-current={active === id ? "location" : undefined}>{label}</a>)}
  </nav>;
}
