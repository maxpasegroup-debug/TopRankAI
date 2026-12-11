"use client";
import { useEffect, useState } from "react";
import { enablePush, disablePush } from "@/server/actions/notification-device";

export function NotificationPreferences({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<"loading" | "off" | "on" | "blocked" | "unavailable">("loading");
  const [sound, setSound] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  useEffect(() => {
    setSound(localStorage.getItem("toprank-notice-sound") !== "off");
    if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) { setState("unavailable"); return; }
    if (Notification.permission === "denied") { setState("blocked"); return; }
    navigator.serviceWorker.getRegistration("/").then(async reg => {
      const sub = await reg?.pushManager.getSubscription();
      if (sub && Notification.permission === "granted") { await enablePush(sub.toJSON()); setState("on"); }
      else setState("off");
    }).catch(() => setState("off"));
  }, [publicKey]);
  async function togglePush() {
    setBusy(true); setFeedback("");
    try {
      if (state !== "on" && await Notification.requestPermission() !== "granted") {
        setState(Notification.permission === "denied" ? "blocked" : "off"); return;
      }
      await navigator.serviceWorker.register("/notifications-sw.js");
      const reg = await navigator.serviceWorker.ready;
      const old = await reg.pushManager.getSubscription();
      if (state === "on") {
        if (old) { await disablePush(old.endpoint); await old.unsubscribe(); }
        setState("off");
      } else {
        const sub = old ?? await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey! });
        await enablePush(sub.toJSON()); setState("on");
      }
    } catch { setFeedback("Couldn’t update browser alerts. Try again."); }
    finally { setBusy(false); }
  }
  return <section className="tp-card tp-card-pad tp-stack tp-gap-12">
    <h2>Paper reminders</h2>
    <p>Get an alert when your scheduled paper opens. Set its start time in Dream Book.</p>
    <div className="tp-row tp-wrap tp-gap-12">
      {["off", "on"].includes(state) && <button className="tp-btn" disabled={busy} aria-pressed={state === "on"} onClick={togglePush}>{state === "on" ? "Turn off browser alerts" : "Enable browser alerts"}</button>}
      <button className="tp-btn tp-btn-ghost" aria-pressed={sound} onClick={() => { localStorage.setItem("toprank-notice-sound", sound ? "off" : "on"); setSound(!sound); }}>{sound ? "Workspace sound on" : "Workspace sound off"}</button>
    </div>
    {state === "blocked" && <small>To enable browser alerts, allow notifications in this site’s browser settings.</small>}
    {state === "unavailable" && <small>Browser alerts are unavailable on this device. Your reminders still appear in this inbox.</small>}
    {feedback && <p role="status">{feedback}</p>}
  </section>;
}
