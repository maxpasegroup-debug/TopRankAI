"use client";

import { useEffect } from "react";
import { EVA } from "@/components/eva/eva-companion";
import { Icon } from "../Icon";

export type TimeNoticeLevel = "info" | "warn" | "danger" | "critical" | "over";

export type TimerNoticeData = {
  id: number;
  level: TimeNoticeLevel;
  title: string;
  detail: string;
};

export function TimerNotice({ notice, onDismiss, speak }: {
  notice: TimerNoticeData;
  onDismiss: () => void;
  speak: boolean;
}) {
  useEffect(() => {
    if (!speak || !window.speechSynthesis) return;
    const speech = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(notice.title + ". " + notice.detail);
    utterance.lang = "en-IN";
    let finished = false;
    utterance.onend = utterance.onerror = () => { finished = true; };
    speech.speak(utterance);
    return () => { if (!finished) speech.cancel(); };
  }, [notice, speak]);

  return <div className="eva-time-anchor">
    <aside className="eva-time-note" data-level={notice.level} aria-label="Exam time reminder">
      <div className="eva-time-flight">
        <span className="eva-time-orb" inert aria-hidden="true">
          <EVA compact state={notice.level === "over" ? "encouraging" : "speaking"} />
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
