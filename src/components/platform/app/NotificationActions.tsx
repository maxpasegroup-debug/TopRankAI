"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "../Icon";
import { toast } from "../AppToaster";
import { readAllNotifications, readNotification } from "@/server/actions/platform";

export function NotificationActions({ unread, id, open }: { unread: number; id?: string; open?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function markOne() {
    if (!id) return;
    startTransition(async () => {
      await readNotification(id);
      toast.success("Notification marked read.");
      window.dispatchEvent(new Event("toprank-inbox"));
      router.refresh();
    });
  }

  function markAll() {
    startTransition(async () => {
      try {
        await readAllNotifications();
        toast.success("All notifications marked read.");
        window.dispatchEvent(new Event("toprank-inbox"));
        router.refresh();
      } catch {
        toast.error("Couldn’t mark all notifications read. Please try again.");
      }
    });
  }

  if (open && id) return <button type="button" className="tp-btn tp-btn-soft tp-btn-sm" disabled={pending} onClick={() => startTransition(async () => {
    try {
      const res = await fetch("/api/notifications", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({id}) });
      if (!res.ok) throw new Error();
      const { href } = await res.json(); window.dispatchEvent(new Event("toprank-inbox")); router.push(href); router.refresh();
    } catch { toast.error("Couldn’t open this notification. Try again."); }
  })}>Open</button>;

  if (id) {
    return (
      <button type="button" className="tp-btn tp-btn-ghost tp-btn-sm" onClick={markOne} disabled={pending}>
        Mark read
      </button>
    );
  }

  if (!unread) return <span className="notices-read" role="status"><Icon name="check" size={16} /> All read</span>;

  return (
    <button type="button" className="tp-btn tp-btn-soft tp-btn-sm" onClick={markAll} disabled={pending}>
      <Icon name="check" size={16} /> Mark all read
    </button>
  );
}
