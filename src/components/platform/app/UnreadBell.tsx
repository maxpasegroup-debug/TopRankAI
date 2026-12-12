"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { io } from "socket.io-client";
import { toast } from "../AppToaster";
import { Icon } from "../Icon";

type Unlock = { id:string; title:string; body:string };
const displayed = new Set<string>();

function showBadges(badges: Unlock[]) {
  let seen: string[] = [];
  try { seen = JSON.parse(localStorage.getItem("toprank-shown-badges") || "[]"); } catch { /* Private browsing */ }
  if (!Array.isArray(seen)) seen = [];
  const fresh = badges.filter(b => !displayed.has(b.id) && !seen.includes(b.id));
  if (!fresh.length) return;
  for (const b of fresh) displayed.add(b.id);
  try { localStorage.setItem("toprank-shown-badges",JSON.stringify([...fresh.map(b=>b.id),...seen].slice(0,64))); } catch { /* Tab memory is enough. */ }
  toast.custom(t => <div className="tp-toast-card" data-visible={t.visible} role="status">
    <h4 style={{display:"flex",alignItems:"center",gap:12}}><span aria-hidden="true" style={{display:"grid",placeItems:"center",width:36,height:36,borderRadius:"50%",background:"#fff1cb",color:"#865000",flexShrink:0}}><Icon name="trophy" size={20} /></span> {fresh.length === 1 ? fresh[0].title : fresh.length + " achievements unlocked!"}</h4>
    <p>{fresh.length === 1 ? fresh[0].body : fresh.map(b => b.title.replace(/^Achievement unlocked[ ·:]+/,"")).join(" · ")}</p>
    <div className="tp-toast-actions">
      <button type="button" className="tp-btn tp-btn-ghost tp-btn-sm" onClick={()=>toast.dismiss(t.id)}>Close</button>
      <Link className="tp-btn tp-btn-sm" href="/app/achievements" onClick={()=>{ toast.dismiss(t.id); void Promise.allSettled(fresh.map(({id}) => fetch("/api/notifications", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id})}))).then(()=>window.dispatchEvent(new Event("toprank-inbox"))); }}>View achievements</Link>
    </div>
  </div>, {duration:7500,position:"top-center"});
}

export function UnreadBell({ initial, paid }: { initial: number; paid: boolean }) {
  const router = useRouter();
  const [count, setCount] = useState(initial);
  useEffect(() => { setCount(initial); }, [initial]);
  useEffect(() => {
    let active = true, fetching = false, refreshAgain = false, previous: string | null | undefined;
    let audio: AudioContext | undefined;
    let badgeTimer: number | undefined, delayed = false;
    function unlock() {
      if (!window.AudioContext) return;
      audio ??= new AudioContext();
      void audio.resume().catch(() => {});
    }
    function chime() {
      if (!document.hasFocus() || !audio || audio.state !== "running" || localStorage.getItem("toprank-notice-sound") === "off") return;
      const oscillator = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
      oscillator.frequency.setValueAtTime(660,t); oscillator.frequency.setValueAtTime(880,t+.10);
      gain.gain.setValueAtTime(.0001,t); gain.gain.exponentialRampToValueAtTime(.065,t+.02); gain.gain.exponentialRampToValueAtTime(.0001,t+.32);
      oscillator.connect(gain); gain.connect(audio.destination); oscillator.start(t); oscillator.stop(t+.33);
    }
    async function refresh() {
      if (!active || document.visibilityState !== "visible") return;
      if (fetching) { refreshAgain = true; return; }
      fetching = true;
      try {
        const res = await fetch("/api/notifications", { cache: "no-store" });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (!active) return;
        if (data.achievements?.length) {
          if (document.querySelector(".eva-celebration") || (!delayed && document.querySelector(".tp-player, .ranking-player"))) {
            delayed = true;
            if (!badgeTimer) badgeTimer = window.setTimeout(() => { badgeTimer = undefined; void refresh(); }, 3000);
          } else showBadges(data.achievements);
        }
        if (previous !== undefined && data.latest && previous !== data.latest && data.newUnread) chime();
        if (typeof data.paid === "boolean" && data.paid !== paid) router.refresh();
        previous = data.latest ?? null; setCount(data.unread);
      } catch { /* Refresh on focus or the next interval. */ }
      finally { fetching = false; if (refreshAgain) { refreshAgain = false; void refresh(); } }
    }
    function message(event: MessageEvent) { if (event.data?.type === "toprank-inbox") void refresh(); }
    document.addEventListener("pointerdown", unlock, { once: true }); document.addEventListener("keydown", unlock, { once: true });
    document.addEventListener("visibilitychange", refresh); window.addEventListener("toprank-inbox", refresh);
    navigator.serviceWorker?.addEventListener("message", message);
    const socket = io({ transports:["websocket"], reconnectionDelayMax:30000 });
    let refreshTimer: number | undefined;
    function updatePage() {
      if (refreshTimer) return;
      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined;
        if (active && document.visibilityState === "visible") router.refresh();
      }, 450);
    }
    socket.on("connect", refresh);
    socket.on("inbox", () => {
      void refresh();
      if (["/app/notifications","/app/achievements","/app/subscriptions","/app/training"].includes(location.pathname)) updatePage();
    });
    socket.on("ranking", () => {
      if (location.pathname === "/app/rank" && !new URLSearchParams(location.search).has("view")) updatePage();
    });
    // Keep the inbox usable during connection loss and on hosts without WebSockets.
    let ticks = 0;
    const timer = setInterval(() => { if (!socket.connected || ++ticks % 4 === 0) void refresh(); }, 30000);
    void refresh();
    return () => { active = false; socket.disconnect(); clearTimeout(refreshTimer); clearTimeout(badgeTimer); clearInterval(timer); void audio?.close();
      document.removeEventListener("pointerdown", unlock); document.removeEventListener("keydown", unlock);
      document.removeEventListener("visibilitychange", refresh); window.removeEventListener("toprank-inbox", refresh);
      navigator.serviceWorker?.removeEventListener("message", message);
    };
  }, [paid, router]);
  return <Link className="tp-theme inbox-bell" href="/app/notifications" aria-label={`Notifications, ${count} unread`}>
    <Icon name="bell" />{count > 0 && <span>{count > 99 ? "99+" : count}</span>}
  </Link>;
}
