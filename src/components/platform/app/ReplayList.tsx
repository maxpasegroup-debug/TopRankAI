"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Row = { id: string; title: string; expiresAt: number; minutes: number; count: number };

export function ReplayList({ papers, resumableOnly }: { papers: Row[]; resumableOnly: boolean }) {
  const [now, setNow] = useState(0);
  const [saved, setSaved] = useState<string[]>([]);
  useEffect(() => {
    try {
      setSaved(papers.filter(p => sessionStorage.getItem("toprank_replay_" + p.id)).map(p => p.id));
    } catch { /* Optional. */ }
    setNow(Date.now());
  }, [papers]);
  const active = papers.filter(p => p.expiresAt > now && (!resumableOnly || saved.includes(p.id)));
  const nextExpiry = active.at(-1)?.expiresAt;
  useEffect(() => {
    if (!nextExpiry) return;
    const update = () => setNow(Date.now());
    const timer = setTimeout(update, Math.max(0, nextExpiry - Date.now() + 1));
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, [nextExpiry]);

  if (resumableOnly && !active.length) return null;
  return <section className="studio-panel">
    <h2>{resumableOnly ? "Continue free practice" : "Redo papers"}</h2>
    {!resumableOnly && <p>Repeat a submitted paper as often as you like for 72 hours after your original submission. You get the same questions, with no new generation or credit charge. Redos never change My Evolution, your original result or your achievements.</p>}
    {active.map(p => <Link key={p.id} className="studio-row" prefetch={false} href={"/app/training/redo/" + p.id}>
      <span><b>{p.title}</b><br />{p.count} questions · {p.minutes} min · Expires {new Date(p.expiresAt).toLocaleString("en-IN", {
        day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
      })} IST</span><strong className="studio-action">{saved.includes(p.id) ? "Resume practice" : "Redo for free"}</strong>
    </Link>)}
    {!active.length && <p className="tp-mt-16">No recent papers for this dream. Older results are still in History.</p>}
  </section>;
}
