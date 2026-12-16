"use client";

import { useEffect, useState } from "react";

export function ArcadeFocus() {
  const [available, setAvailable] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setAvailable(document.fullscreenEnabled);
    const sync = () => setExpanded(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);
  if (!available) return null;
  return <><button type="button" className="arcade-focus" aria-pressed={expanded} onClick={async event => {
    const room = event.currentTarget.closest<HTMLElement>(".game-room");
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await room?.requestFullscreen();
      setError("");
    } catch { setError("Full screen is unavailable in this window."); }
  }}>{expanded ? "Exit full screen" : "Full screen"}</button>{error && <small role="status">{error}</small>}</>;
}
