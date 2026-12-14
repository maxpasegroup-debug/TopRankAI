"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "./Icon";

export type MarqueeExam = { label: string; href: string };

export function ExamMarquee({ exams }: { exams: MarqueeExam[] }) {
  const viewport = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const firstList = useRef<HTMLDivElement>(null);
  const [tabStop, setTabStop] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const view = viewport.current;
    const track = strip.current;
    const list = firstList.current;
    const bar = view?.closest("nav");
    if (
      !view ||
      !list ||
      !track ||
      !bar ||
      paused ||
      reduced ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const pixelsPerMs = 0.041;
    let motion: Animation | undefined;
    let resumeTimer = 0;
    let width = list.getBoundingClientRect().width;
    let visible = false;
    let hovered = bar.matches(":hover") && matchMedia("(hover: hover)").matches;
    let touching = false;

    // Hand the offset back to the native scroller for focus, dragging and pause.
    const stop = () => {
      if (!motion) return;
      const offset = Number(motion.currentTime) * pixelsPerMs;
      motion.cancel();
      motion = undefined;
      if (width > 0) view.scrollLeft = (offset + view.scrollLeft) % width;
    };
    const sync = () => {
      if (
        !visible || document.hidden || hovered || touching ||
        view.contains(document.activeElement) || width <= view.clientWidth
      ) {
        stop();
        return;
      }
      if (motion) return;
      const start = view.scrollLeft % width;
      view.scrollLeft = 0;
      motion = track.animate(
        [{ transform: "translateX(0)" }, { transform: `translateX(-${width}px)` }],
        { duration: width / pixelsPerMs, iterations: Infinity },
      );
      motion.currentTime = start / pixelsPerMs;
    };
    const enter = (event: PointerEvent) => {
      if (event.pointerType !== "touch") {
        hovered = true;
        sync();
      }
    };
    const leave = () => {
      hovered = false;
      sync();
    };
    const down = () => {
      clearTimeout(resumeTimer);
      touching = true;
      sync();
    };
    const up = () => {
      if (!touching) return;
      clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(() => {
        touching = false;
        sync();
      }, 500);
    };
    const afterFocus = () => queueMicrotask(sync);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    const resize = new ResizeObserver(() => {
      stop();
      width = list.getBoundingClientRect().width;
      sync();
    });
    visibility.observe(view);
    resize.observe(list);
    resize.observe(view);
    bar.addEventListener("pointerenter", enter);
    bar.addEventListener("pointerleave", leave);
    view.addEventListener("touchstart", down, { passive: true });
    view.addEventListener("touchend", up);
    view.addEventListener("touchcancel", up);
    bar.addEventListener("focusin", sync);
    bar.addEventListener("focusout", afterFocus);
    document.addEventListener("visibilitychange", sync);
    return () => {
      visible = false;
      clearTimeout(resumeTimer);
      stop();
      visibility.disconnect();
      resize.disconnect();
      bar.removeEventListener("pointerenter", enter);
      bar.removeEventListener("pointerleave", leave);
      view.removeEventListener("touchstart", down);
      view.removeEventListener("touchend", up);
      view.removeEventListener("touchcancel", up);
      bar.removeEventListener("focusin", sync);
      bar.removeEventListener("focusout", afterFocus);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [paused, reduced]);

  return (
    <nav className="exam-marquee" aria-label="Exam directory highlights">
      <Link href="/exams" className="exam-marquee-label">
        Exam directory <Icon name="arrow-right" size={15} />
      </Link>
      <div
        ref={viewport}
        className="exam-marquee-viewport"
        onKeyDown={(event) => {
          if (
            !(event.target instanceof HTMLAnchorElement) ||
            !["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key)
          )
            return;
          event.preventDefault();
          const links = firstList.current?.querySelectorAll("a");
          if (!links?.length) return;
          const index = Array.from(links).indexOf(event.target);
          let next = event.key === "Home" ? 0 : links.length - 1;
          if (event.key === "ArrowRight") next = (index + 1) % links.length;
          if (event.key === "ArrowLeft")
            next = (index - 1 + links.length) % links.length;
          setTabStop(next);
          links[next].focus();
        }}
      >
        <div className="exam-marquee-strip" ref={strip}>
          {[false, true].map((duplicate) => (
            <div
              key={String(duplicate)}
              ref={duplicate ? undefined : firstList}
              className="exam-marquee-list"
              aria-hidden={duplicate || undefined}
            >
              {exams.map((exam, index) => (
                <Link
                  key={exam.href}
                  href={exam.href}
                  prefetch={false}
                  tabIndex={!duplicate && index === tabStop ? 0 : -1}
                >
                  {exam.label}
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
      {!reduced && (
        <button
          type="button"
          className="exam-marquee-control"
          aria-label={paused ? "Play exam ticker" : "Pause exam ticker"}
          onClick={() => setPaused(!paused)}
        >
          {paused ? (
            <Icon name="play" size={15} />
          ) : (
            <span className="ticker-pause" aria-hidden="true" />
          )}
        </button>
      )}
    </nav>
  );
}
