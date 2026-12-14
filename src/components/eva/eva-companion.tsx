"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { RobotContext } from "./eva-context";
import "./clay.css";

export const evaStates = [
  "idle",
  "listening",
  "thinking",
  "speaking",
  "working",
  "success",
  "encouraging",
  "sleeping",
  "curious",
] as const;
export type EvaState = (typeof evaStates)[number];
export function activityState(
  context: RobotContext,
  speaking: boolean,
): EvaState {
  if (speaking) return "speaking";
  if (context.phase === "complete" || context.breakSaved) return "success";
  if (
    context.phase === "error" ||
    context.phase === "unavailable" ||
    context.phase === "between"
  )
    return "encouraging";
  if (context.phase === "loading" || context.phase === "preparing")
    return "thinking";
  if (
    context.backgroundPreparing ||
    context.phase === "saving" ||
    context.phase === "submitting"
  )
    return "working";
  if (context.phase === "section" || context.selectionKey) return "listening";
  return "idle";
}
function EvaFace() {
  return (
    <>
      <span className="eva-shadow" />
      <span className="eva-body">
        <span className="eva-eyes">
          {[0, 1].map((i) => (
            <i key={i}>
              <b />
            </i>
          ))}
        </span>
      </span>
      <span className="eva-glints" aria-hidden="true">
        ✦
      </span>
    </>
  );
}

export function EvaPortrait({ decorative = false, mood }: { decorative?: boolean; mood?: EvaState | "concerned" }) {
  return (
    <span className="eva-clay eva-portrait" data-state={mood ?? "idle"} data-visible={Boolean(mood)}
      role={decorative ? undefined : "img"} aria-label={decorative ? undefined : "EVA"} aria-hidden={decorative || undefined}>
      <EvaFace />
    </span>
  );
}

export function EVA({
  state = "idle",
  compact = false,
  speed = 1,
  intensity = 1,
}: {
  state?: EvaState;
  compact?: boolean;
  speed?: number;
  intensity?: number;
}) {
  const host = useRef<HTMLButtonElement>(null);
  const [visible, setVisible] = useState(true),
    [asleep, setAsleep] = useState(false);
  const [reaction, setReaction] = useState(false),
    [settled, setSettled] = useState(false);
  useEffect(() => {
    setSettled(false);
    if (state !== "success" && state !== "curious") return;
    const timer = setTimeout(() => setSettled(true), 1900);
    return () => clearTimeout(timer);
  }, [state]);
  useEffect(() => {
    if (!reaction) return;
    const timer = setTimeout(() => setReaction(false), 1300);
    return () => clearTimeout(timer);
  }, [reaction]);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let inView = true;
    function sync() {
      setVisible(inView && !document.hidden);
    }
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(element);
    document.addEventListener("visibilitychange", sync);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);
  useEffect(() => {
    if (!visible || state !== "idle") {
      setAsleep(false);
      return;
    }
    let timer = 0,
      last = 0;
    function wake() {
      const now = performance.now();
      if (last && now - last < 800) return;
      last = now;
      setAsleep(false);
      clearTimeout(timer);
      timer = window.setTimeout(() => setAsleep(true), 65000);
    }
    wake();
    window.addEventListener("pointermove", wake, { passive: true });
    window.addEventListener("keydown", wake);
    window.addEventListener("pointerdown", wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("keydown", wake);
      window.removeEventListener("pointerdown", wake);
    };
  }, [visible, state]);
  const mood =
    reaction && (state === "idle" || state === "encouraging" || settled)
      ? "curious"
      : asleep && state === "idle"
        ? "sleeping"
        : settled
          ? "idle"
          : state;
  return (
    <button
      type="button"
      ref={host}
      className="eva-clay"
      data-eva="clay"
      data-state={mood}
      data-visible={visible}
      data-compact={compact || undefined}
      style={
        {
          "--eva-speed": Math.max(0.35, Math.min(2, speed)),
          "--eva-motion": Math.max(0, Math.min(1.4, intensity)),
        } as CSSProperties
      }
      aria-label={`Say hello to EVA, currently ${mood}`}
      onClick={() => {
        setAsleep(false);
        setReaction(true);
      }}
      onPointerMove={(event) => {
        const el = event.currentTarget,
          r = el.getBoundingClientRect();
        el.style.setProperty(
          "--look-x",
          ((event.clientX - r.left) / r.width - 0.5) * 18 + "%",
        );
        el.style.setProperty(
          "--look-y",
          ((event.clientY - r.top) / r.height - 0.5) * 18 + "%",
        );
      }}
      onPointerLeave={(event) => {
        event.currentTarget.style.removeProperty("--look-x");
        event.currentTarget.style.removeProperty("--look-y");
      }}
    >
      <EvaFace />
    </button>
  );
}
export function EvaCompanion({
  context,
  speaking = false,
  compact = false,
}: {
  context: RobotContext;
  speaking?: boolean;
  compact?: boolean;
}) {
  return <EVA state={activityState(context, speaking)} compact={compact} />;
}
