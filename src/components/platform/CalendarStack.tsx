"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./Icon";

type Card = { name: string; stage: string; date: string; url: string };

export function CalendarStack({ cards }: { cards: Card[] }) {
  const root = useRef<HTMLDivElement>(null);
  const count = cards.length;
  const [position, setPosition] = useState({ index: 0, direction: 0 });
  const { index, direction } = position;

  const advance = useCallback((by: number) => {
    setPosition(current => ({
      index: (current.index + by + count) % count,
      direction: Math.sign(by),
    }));
  }, [count]);

  useEffect(() => {
    const container = root.current;
    const panel = container?.firstElementChild;
    if (!container || !(panel instanceof HTMLElement) || count < 2) return;
    let disposed = false;
    let cleanup = () => {};

    async function animate(track: HTMLElement, deck: HTMLElement) {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (disposed) return;
      gsap.registerPlugin(ScrollTrigger);
      const media = gsap.matchMedia();
      media.add("(prefers-reduced-motion: no-preference)", () => {
        // Keep the scroll preview short. The picker and arrows reach every sitting.
        const steps = Math.min(4, count - 1);
        const header = document.querySelector(".tp-site-header");
        let step = 0;
        const measure = () => {
          const top = header?.getBoundingClientRect().height ?? 0;
          const space = window.innerHeight - top - deck.offsetHeight;
          const distance = space >= 0 ? steps * Math.min(320, window.innerHeight * .38) : 0;
          track.style.setProperty("--dates-top", (top + space / 2) + "px");
          track.style.setProperty("--dates-run", distance + "px");
        };
        measure();
        const trigger = ScrollTrigger.create({
          trigger: track,
          start: () => "top " + track.style.getPropertyValue("--dates-top"),
          end: () => "+=" + Math.max(1, track.offsetHeight - deck.offsetHeight),
          onRefreshInit: measure,
          onUpdate: self => {
            if (track.offsetHeight === deck.offsetHeight) return;
            const next = Math.round(self.progress * steps);
            if (next !== step) advance(next - step);
            step = next;
          },
        });
        const observer = new ResizeObserver(() => ScrollTrigger.refresh());
        observer.observe(deck);
        return () => {
          observer.disconnect();
          trigger.kill();
          track.style.removeProperty("--dates-top");
          track.style.removeProperty("--dates-run");
        };
      });
      cleanup = () => media.revert();
    }
    const motion = matchMedia("(prefers-reduced-motion: no-preference)");
    let nearby = false;
    let started = false;
    const start = () => {
      if (!nearby || !motion.matches || started) return;
      started = true;
      void animate(container, panel).catch(() => { /* The arrows and picker still work. */ });
    };
    const visibility = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      nearby = true;
      visibility.disconnect();
      start();
    }, { rootMargin: "500px" });
    visibility.observe(container);
    motion.addEventListener("change", start);
    return () => {
      disposed = true;
      visibility.disconnect();
      motion.removeEventListener("change", start);
      cleanup();
    };
  }, [count, advance]);

  const offsets = [0, 1, -1, 2, -2].slice(0, count);
  const choices = useMemo(() => cards.map((card, i) => ({ i, label: [card.name, card.stage, card.date].join(" · ") }))
    .sort((a, b) => a.label.localeCompare(b.label, "en-IN")), [cards]);

  return (
    <div ref={root} id="exam-dates" className="dates-track">
      <div className="dates-panel" role="region" aria-labelledby="dates-title" aria-roledescription="carousel">
        <h2 id="dates-title">Official exam dates</h2>
        <div className="dates-fan" data-direction={direction} aria-live="polite" aria-atomic="true">
          {offsets.map(offset => {
            const i = (index + offset + count) % count;
            const card = cards[i];
            return (
              <a className="dates-card" key={i} data-position={offset} data-colour={i % 5}
                href={card.url} target="_blank" rel="noopener noreferrer"
                inert={offset !== 0} aria-hidden={offset !== 0}>
                <span className="dates-stamp">
                  <Icon name="calendar" size={21} />
                  {card.date}
                </span>
                <span className="dates-identity">
                  <strong data-long={card.name.length > 16}>{card.name}</strong>
                  <span>{card.stage}</span>
                </span>
                <span className="dates-bottom">
                  <span>Official notice <Icon name="arrow-right" size={17} /></span>
                  <span className="tp-sr">(opens in a new tab)</span>
                  <span>{i + 1} / {count}</span>
                </span>
              </a>
            );
          })}
        </div>
        {count > 1 && (
          <div className="dates-controls">
            <button type="button" aria-label="Previous exam" onClick={() => advance(-1)}>
              <Icon name="arrow-left" />
            </button>
            <label>
              Choose an exam <Icon name="chevron-down" size={16} />
              <select aria-label="Choose an exam" value={index}
                onChange={e => advance(Number(e.target.value) - index)}>
                {choices.map(({ i, label }) => <option key={i} value={i}>{label}</option>)}
              </select>
            </label>
            <button type="button" aria-label="Next exam" onClick={() => advance(1)}>
              <Icon name="arrow-right" />
            </button>
          </div>
        )}
        <noscript>
          <ul>
            {choices.map(({ i, label }) => <li key={i}><a href={cards[i].url}>{label}</a></li>)}
          </ul>
        </noscript>
      </div>
    </div>
  );
}
