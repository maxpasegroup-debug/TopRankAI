"use client";

import { useState, useTransition } from "react";
import { readFeedback } from "@/server/actions/read-feedback";
import { toast } from "../AppToaster";

export function FeedbackMessage({ id, seen }: { id: string; seen: boolean }) {
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof readFeedback>>>(null);
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  function toggle() {
    if (detail) { setOpen(!open); return; }
    start(async () => {
      try {
        const result = await readFeedback(id);
        if (!result) { toast.error("This message is no longer available."); return; }
        setDetail(result);
        setOpen(true);
      } catch { toast.error("The message couldn’t be opened. Please try again."); }
    });
  }
  return <div>
    <button type="button" className="tp-btn tp-btn-ghost tp-btn-sm" aria-expanded={open} aria-controls={"message-" + id}
      onClick={toggle} disabled={busy}>{busy ? "Opening…" : open ? "Hide message" : seen || detail ? "View message" : "Open unread message"}</button>
    <div id={"message-" + id} hidden={!open}>{detail && <>
      {detail.message && <p className="feedback-body">{detail.message}</p>}
      {detail.images.length > 0 && <div className="feedback-images">{detail.images.map((image, index) =>
        <a key={image.id} href={"/api/admin/feedback/images/" + image.id} target="_blank" rel="noopener noreferrer">
          <img src={"/api/admin/feedback/images/" + image.id} loading="lazy" alt={"Open attachment " + (index + 1) + " full size"} />
        </a>)}</div>}
      <small>First opened by {detail.reviewer || "a former administrator"}{detail.readAt && <> · <time dateTime={detail.readAt}>{new Date(detail.readAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</time></>}</small>
    </>}</div>
  </div>;
}
