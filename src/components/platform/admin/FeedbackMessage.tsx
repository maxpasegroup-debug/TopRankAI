"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { readFeedback } from "@/server/actions/read-feedback";
import { feedbackCopy, type FeedbackCategory } from "@/shared/learner-feedback";
import { Icon } from "../Icon";
import { toast } from "../AppToaster";

const icons = { FEEDBACK: "message", BUG_REPORT: "flag", SUGGESTION: "spark" } as const;
const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
type Props = { id: string; seen: boolean; category: FeedbackCategory; sender: string; email: string; sentAt: string; preview: string; imageCount: number };

export function FeedbackMessage({ id, seen, category, sender, email, sentAt, preview, imageCount }: Props) {
  const router = useRouter();
  const [detail, setDetail] = useState<Awaited<ReturnType<typeof readFeedback>>>(null);
  const [open, setOpen] = useState(false);
  const [busy, start] = useTransition();
  const unread = !seen && !detail;
  const imageLabel = imageCount + (imageCount === 1 ? " image" : " images");
  function toggle() {
    if (detail) { setOpen(!open); return; }
    start(async () => {
      try {
        const result = await readFeedback(id);
        if (!result) { toast.error("This message is no longer available."); return; }
        setDetail(result);
        setOpen(true);
        if (!seen) router.refresh();
      } catch { toast.error("The message couldn’t be opened. Please try again."); }
    });
  }
  return <article className="inbox-message" data-unread={unread}>
    <button type="button" className="inbox-summary" aria-expanded={open} aria-controls={"message-" + id}
      aria-label={(open ? "Collapse " : "Open ") + feedbackCopy[category].label.toLowerCase() + " from " + sender}
      onClick={toggle} disabled={busy}>
      <span className="inbox-summary-main">
        <span className="inbox-headline">
          <span className="inbox-kind" data-kind={category}><Icon name={icons[category]} size={15} />{feedbackCopy[category].label}</span>
          <span className="inbox-read-state">{unread ? "Unread" : "Read"}</span>
        </span>
        <span className="inbox-sender"><strong>{sender}</strong><span>{email}</span></span>
        {!open && <span className="inbox-preview">{preview || (imageCount ? imageLabel + " attached" : "View message")}</span>}
      </span>
      <span className="inbox-side"><time dateTime={sentAt}>{date.format(new Date(sentAt))} IST</time>
        {imageCount > 0 && (preview || open) && <span><Icon name="paperclip" size={15} />{imageLabel}</span>}
      </span>
      <Icon name={open ? "chevron-down" : "chevron-right"} size={18} />
    </button>
    <div className="inbox-detail" id={"message-" + id} hidden={!open}>{detail && <>
      {detail.message && <p className="feedback-body">{detail.message}</p>}
      {detail.images.length > 0 && <div className="feedback-images">{detail.images.map((image, index) =>
        <a key={image.id} href={"/api/admin/feedback/images/" + image.id} target="_blank" rel="noopener noreferrer">
          <img src={"/api/admin/feedback/images/" + image.id} loading="lazy" alt={"Open attachment " + (index + 1) + " full size"} />
        </a>)}</div>}
      <small>First opened by {detail.reviewer || "a former administrator"}{detail.readAt && <> · <time dateTime={detail.readAt}>{date.format(new Date(detail.readAt))} IST</time></>}</small>
    </>}</div>
  </article>;
}
