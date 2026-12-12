"use client";

import { useEffect, useState, type ReactNode } from "react";
import "@/components/eva/assessment/assessment.css";
import { EVA } from "@/components/eva/eva-companion";
import { Icon } from "../Icon";

export type TimeNoticeLevel = "info" | "warn" | "danger" | "critical" | "over";

export type TimerNoticeData = {
  id: number;
  level: TimeNoticeLevel;
  seconds: number;
  title: string;
  detail: string;
};

export function TimerNotice({ notice, onDismiss }: {
  notice: TimerNoticeData;
  onDismiss: () => void;
}) {
  return <div className="eva-time-anchor">
    <aside className="eva-time-note" data-level={notice.level} data-seconds={notice.seconds} aria-label="Exam time reminder">
      <div className="eva-time-flight">
        <span className="eva-time-orb" inert aria-hidden="true">
          <EVA compact state={notice.level === "over" ? "encouraging" : "speaking"} />
          {notice.seconds > 0 && notice.seconds <= 60 && <i className="eva-bead" />}
          {notice.seconds > 0 && notice.seconds <= 30 && <i className="eva-bead eva-bead-extra" />}
        </span>
        <div className="eva-speech" role={notice.level === "over" || notice.level === "critical" ? "alert" : "status"} aria-atomic="true">
          <strong>{notice.title}!</strong>
          <span>{notice.detail}</span>
        </div>
      </div>
    </aside>
    <button type="button" onClick={onDismiss} aria-label="Dismiss time reminder"><Icon name="x" size={16} /></button>
  </div>;
}

// The submit action can redirect during revalidation. Only the tab that
// submitted the paper should celebrate, and only on a confirmed result.
const marker = "eva-submission";
export function rememberSubmission(id: string) {
  try { sessionStorage.setItem(marker, id); } catch { /* Results remain accessible. */ }
}

export function clearSubmission(id: string) {
  try { if (sessionStorage.getItem(marker) === id) sessionStorage.removeItem(marker); } catch { /* Optional. */ }
}

export function SubmissionCelebration({ attemptId, children }: { attemptId?: string; children: ReactNode }) {
  const [phase, setPhase] = useState<"check" | "show" | "done">(attemptId ? "check" : "show");
  useEffect(() => {
    if (phase === "check") {
      try {
        setPhase(sessionStorage.getItem(marker) === attemptId ? "show" : "done");
      } catch { setPhase("done"); }
      return;
    }
    if (phase !== "show") return;
    if (attemptId) clearSubmission(attemptId);
    window.scrollTo(0, 0);
    const timer = window.setTimeout(() => setPhase("done"), 2600);
    return () => window.clearTimeout(timer);
  }, [attemptId, phase]);

  if (phase === "done") return children;
  if (phase === "check") return null;
  return <div className="eva-celebration" role="status">
    <span className="eva-time-orb" inert aria-hidden="true">
      <EVA state="success" />
    </span>
    <strong>Paper submitted!</strong>
  </div>;
}
