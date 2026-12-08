"use client";

import { useEffect, useRef } from "react";
import type { RobotContext } from "./eva-context";
import { EvaFrameGovernor, evaInitialQuality, evaRenderBudget } from "./eva-performance";
import { evaParticleMood } from "./eva-particles";
import { createEvaParticleRenderer } from "./eva-particle-renderer";

export function EvaCompanion({ context, speaking = false, compact = false }: { context: RobotContext; speaking?: boolean; compact?: boolean }) {
  const host = useRef<HTMLSpanElement>(null), wake = useRef<() => void>(() => {});
  const { activity, speed } = evaParticleMood(context, speaking);
  const state = useRef({ activity, speed, selection: context.selectionKey });
  useEffect(() => { state.current = { activity, speed, selection: context.selectionKey }; wake.current(); }, [activity, speed, context.selectionKey]);

  useEffect(() => {
    const element = host.current; if (!element) return;
    const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const governor = new EvaFrameGovernor(evaInitialQuality({ memoryGB: device.deviceMemory, cores: device.hardwareConcurrency, saveData: device.connection?.saveData }));
    const renderer = createEvaParticleRenderer(element, governor.quality);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, last = 0, motion = 0, energy = 0, pulse = 0, visible = true, disposed = false;
    let x = 0, y = 0, targetX = 0, targetY = 0, selection = state.current.selection;
    let budget = evaRenderBudget(governor.quality, 440, 330, devicePixelRatio);
    const still = () => reduced.matches || governor.quality === "still";
    function schedule() { if (!frame && !disposed && visible && !document.hidden) frame = requestAnimationFrame(tick); }
    function tick(now: number) {
      frame = 0; if (disposed || !visible || document.hidden) return;
      const frozen = still(), interval = last ? now - last : 0;
      if (!frozen && interval && interval < 1000 / budget.fps) { schedule(); return; }
      const dt = Math.min(.08, interval / 1000); last = now;
      if (selection !== state.current.selection) { if (state.current.selection) pulse = 1; selection = state.current.selection; }
      if (!frozen) {
        motion += dt * state.current.speed; pulse = Math.max(0, pulse - dt / 1.5);
        energy += (state.current.activity - energy) * Math.min(1, dt * 4);
        x += (targetX - x) * Math.min(1, dt * 3); y += (targetY - y) * Math.min(1, dt * 3);
      }
      const began = performance.now();
      renderer.render({ time: motion, activity: frozen ? 0 : energy, response: frozen ? 0 : pulse, x, y });
      if (!frozen) {
        const previous = governor.quality;
        if (governor.sample(interval, performance.now() - began) !== previous) { renderer.setQuality(governor.quality); resize(); }
        if (!still()) schedule();
      }
    }
    function resize() {
      const bounds = element!.getBoundingClientRect();
      // Render the small portrait at a useful resolution before scaling it into the header.
      const width = compact ? 220 : bounds.width;
      const height = compact ? 220 : bounds.height;
      budget = evaRenderBudget(governor.quality, width, height, devicePixelRatio);
      renderer.resize(width, height, budget.pixelRatio); schedule();
    }
    function suspend() { cancelAnimationFrame(frame); frame = 0; last = 0; governor.reset(); }
    function visibility() { if (document.hidden) suspend(); else schedule(); }
    function motionChange() { suspend(); schedule(); }
    function point(event: PointerEvent) { const b = element!.getBoundingClientRect(); targetX = ((event.clientX - b.left) / b.width - .5) * 2; targetY = -((event.clientY - b.top) / b.height - .5) * 2; schedule(); }
    function leave() { targetX = targetY = 0; schedule(); }
    const sizeObserver = new ResizeObserver(resize);
    const intersection = new IntersectionObserver(entries => { visible = entries[0]?.isIntersecting ?? true; if (visible) schedule(); else suspend(); });
    wake.current = () => { last = 0; schedule(); };
    sizeObserver.observe(element); intersection.observe(element);
    document.addEventListener("visibilitychange", visibility); reduced.addEventListener("change", motionChange);
    element.addEventListener("pointermove", point, { passive: true }); element.addEventListener("pointerleave", leave);
    resize();
    return () => { disposed = true; suspend(); wake.current = () => {}; sizeObserver.disconnect(); intersection.disconnect(); document.removeEventListener("visibilitychange", visibility); reduced.removeEventListener("change", motionChange); element.removeEventListener("pointermove", point); element.removeEventListener("pointerleave", leave); renderer.dispose(); };
  }, [compact]);

  return <span ref={host} className="c10-eva-scene" data-eva="particle-sphere" data-compact={compact || undefined}
    role="img" aria-label="EVA, a luminous sphere of cyan, violet and pink particles" />;
}
