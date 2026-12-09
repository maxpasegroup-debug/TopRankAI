"use client";

import { EvaCompanion } from "@/components/eva/eva-companion";
import { Icon } from "../Icon";

export type TimeNoticeLevel = "info" | "warn" | "danger" | "critical" | "over";

export type TimerNoticeData = {
  id: number;
  level: TimeNoticeLevel;
  title: string;
  detail: string;
};

export function TimerNotice({ notice, onDismiss }: { notice: TimerNoticeData; onDismiss: () => void }) {
  return <div className="eva-time-anchor"><aside className="eva-time-note" data-level={notice.level} aria-label="Exam time reminder">
    <span className="eva-time-orb" aria-hidden="true"><EvaCompanion compact speaking context={{ phase: "question", selectionKey: String(notice.id) }} /></span>
    <div role={notice.level === "over" || notice.level === "critical" ? "alert" : "status"} aria-atomic="true">
      <strong>EVA · {notice.title}</strong><p>{notice.detail}</p>
    </div>
    <button type="button" onClick={onDismiss} aria-label="Dismiss time reminder"><Icon name="x" size={16} /></button>
  </aside></div>;
}
