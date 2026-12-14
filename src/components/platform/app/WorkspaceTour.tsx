"use client";

import { useLayoutEffect, useRef, useState, useTransition } from "react";
import { EvaPortrait } from "@/components/eva/eva-companion";
import { studentPages, studentTools } from "@/shared/student-navigation";
import { Icon } from "../Icon";
import "./workspace-tour.css";

const stops = [...studentPages, ...studentTools];
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function positionTip(dialog: HTMLDialogElement, target: HTMLElement, ring: HTMLElement, tip: HTMLElement) {
  const rect = target.getBoundingClientRect();
  const margin = 12, gap = 18, pad = 2;
  const width = dialog.clientWidth, height = dialog.clientHeight;
  Object.assign(ring.style, {
    left: `${rect.left - pad}px`, top: `${rect.top - pad}px`,
    width: `${rect.width + 2 * pad}px`, height: `${rect.height + 2 * pad}px`,
  });

  const midX = rect.left + rect.width / 2, midY = rect.top + rect.height / 2;
  const above = rect.top - gap - margin, below = height - rect.bottom - gap - margin;
  const beside = rect.right + gap + tip.offsetWidth <= width - margin;
  const side = beside ? "right" : below >= above ? "below" : "above";
  tip.dataset.side = side;
  tip.style.setProperty("--tip-max-height", `${beside ? height - margin * 2 : Math.max(above, below)}px`);
  const left = beside ? rect.right + gap : clamp(midX - tip.offsetWidth / 2, margin, width - tip.offsetWidth - margin);
  const top = beside ? clamp(midY - tip.offsetHeight / 2, margin, height - tip.offsetHeight - margin)
    : side === "below" ? rect.bottom + gap : rect.top - gap - tip.offsetHeight;
  tip.style.left = `${left}px`;
  tip.style.top = `${top}px`;
  const arrow = beside ? clamp(midY - top, 15, tip.offsetHeight - 15) : clamp(midX - left, 15, tip.offsetWidth - 15);
  tip.style.setProperty("--tip-arrow", `${arrow}px`);
}

export function WorkspaceTour({ onFinishAction }: { onFinishAction: () => void | Promise<void> }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ring = useRef<HTMLButtonElement>(null);
  const tip = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const stop = stops[step];
  const title = stop.href === "/app/eva" ? "Talk to EVA" : stop.label;

  useLayoutEffect(() => {
    const node = dialog.current!;
    const rail = document.querySelector<HTMLElement>("#student-menu .studio-rail-scroll");
    const originalScroll = rail?.scrollTop ?? 0;
    node.showModal();
    return () => {
      node.close();
      if (rail) rail.scrollTop = originalScroll;
    };
  }, []);

  useLayoutEffect(() => {
    const layer = dialog.current!, outline = ring.current!, card = tip.current!;
    const target = document.querySelector<HTMLElement>(`#student-menu [data-tour-stop="${stop.href}"]`)!;
    const rail = target.closest<HTMLElement>(".studio-rail-scroll")!;
    function place() {
      // Scroll only the navigation. The student may have a draft or an exam open underneath.
      const bounds = rail.getBoundingClientRect(), item = target.getBoundingClientRect();
      if (item.top < bounds.top + 3) rail.scrollTop += item.top - bounds.top - 3;
      else if (item.bottom > bounds.bottom - 3) rail.scrollTop += item.bottom - bounds.bottom + 3;
      positionTip(layer, target, outline, card);
    }
    place();
    heading.current?.focus({ preventScroll: true });
    const observer = new ResizeObserver(place);
    for (const element of [layer, rail, target, card]) observer.observe(element);
    rail.addEventListener("scroll", place, { passive: true });
    return () => { observer.disconnect(); rail.removeEventListener("scroll", place); };
  }, [stop]);

  function finish() {
    if (pending) return;
    setError("");
    start(async () => {
      try { await onFinishAction(); }
      catch { setError("The tour couldn’t close. Please try again."); }
    });
  }
  const last = step === stops.length - 1;
  function next() {
    if (last) finish();
    else setStep(step + 1);
  }
  return <dialog ref={dialog} className="workspace-tour" aria-label="Workspace tour"
    onCancel={event => { event.preventDefault(); finish(); }}>
    <button ref={ring} type="button" className="workspace-tour-ring" tabIndex={-1}
      aria-label={"Continue from " + title} disabled={pending} onClick={next} />
    <section ref={tip} className="workspace-tour-tip">
      <div className="workspace-tour-content">
        <header><EvaPortrait decorative mood="encouraging" />
          <div><strong>EVA</strong><small id="tour-progress">Step {step + 1} of {stops.length}</small></div>
          <button type="button" className="tour-skip" aria-label="Skip tour" onClick={finish} disabled={pending}>Skip tour</button>
        </header>
        <div className="tour-explanation" key={stop.href}>
          <h2 ref={heading} tabIndex={-1} aria-describedby="tour-progress tour-description">{title}</h2>
          <p id="tour-description">{stop.tourTip}</p>
        </div>
        {error && <p role="alert">{error}</p>}
        <footer>
          {step > 0 && <button type="button" className="tp-btn tp-btn-ghost tp-btn-sm" onClick={() => setStep(step - 1)} disabled={pending}>Back</button>}
          <button type="button" className="tp-btn tp-btn-sm" onClick={next} disabled={pending}>
            {pending ? "Closing…" : last ? "Finish tour" : "Next"}<Icon name="arrow-right" size={15} /></button>
        </footer>
      </div>
    </section>
  </dialog>;
}
