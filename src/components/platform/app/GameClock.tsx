"use client";
import { useEffect, useState } from "react";
import { rankTime } from "@/shared/sunday-exam";

export function GameClock({
  start,
  end,
  serverNow,
}: {
  start: number;
  end?: number;
  serverNow: number;
}) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (end) return;
    const entered = performance.now();
    setNow(serverNow);
    const id = setInterval(
      () => setNow(serverNow + performance.now() - entered),
      1000,
    );
    return () => clearInterval(id);
  }, [serverNow, end]);
  const s = Math.max(0, Math.floor(((end ?? now) - start) / 1000));
  return (
    <time className="game-clock" aria-label="Elapsed time">
      ◷ {rankTime(s)}
    </time>
  );
}
