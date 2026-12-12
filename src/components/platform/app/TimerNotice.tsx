"use client";

import { useEffect, useState } from "react";
import "@/components/eva/assessment/assessment.css";
import { EVA } from "@/components/eva/eva-companion";
import { Icon } from "../Icon";

export type TimeNoticeLevel = "info" | "warn" | "danger" | "critical" | "over" | "submitted";

export type TimerNoticeData = {
  id: number;
  level: TimeNoticeLevel;
  seconds: number;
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
    <aside className="eva-time-note" data-level={notice.level} data-seconds={notice.seconds} aria-label={notice.level === "submitted" ? "Submission confirmation" : "Exam time reminder"}>
      <div className="eva-time-flight">
        <span className="eva-time-orb" inert aria-hidden="true">
          <EVA compact state={notice.level === "submitted" ? "success" : notice.level === "over" ? "encouraging" : "speaking"} />
          {notice.seconds > 0 && notice.seconds <= 60 && <i className="eva-bead" />}
          {notice.seconds > 0 && notice.seconds <= 30 && <i className="eva-bead eva-bead-extra" />}
        </span>
        <div className="eva-speech" role={notice.level === "over" || notice.level === "critical" ? "alert" : "status"} aria-atomic="true">
          <strong>{notice.title}!</strong>
          <span>{notice.detail}</span>
        </div>
      </div>
    </aside>
    <button type="button" onClick={onDismiss} aria-label={notice.level === "submitted" ? "Dismiss confirmation" : "Dismiss time reminder"}><Icon name="x" size={16} /></button>
  </div>;
}

const submitted: TimerNoticeData = {
  id: 0, level: "submitted", seconds: 0, title: "Paper submitted", detail: "You did it! Your results are ready.",
};

// The server can redirect as soon as scoring finishes. Carry the speech
// preference through that navigation, but only celebrate a confirmed result.
export function rememberTimedSubmission(attemptId: string, speak: boolean) {
  try {
    sessionStorage.setItem("eva-timed-submit", JSON.stringify({ attemptId, speak }));
  } catch { /* The confirmation still works without browser storage. */ }
}

export function SubmissionCelebration({ attemptId, practiceVoice }: { attemptId?: string; practiceVoice?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [speak, setSpeak] = useState(practiceVoice ?? false);
  useEffect(() => {
    if (attemptId) {
      try {
        const remembered = JSON.parse(sessionStorage.getItem("eva-timed-submit") || "null");
        if (remembered?.attemptId !== attemptId) return;
        sessionStorage.removeItem("eva-timed-submit");
        setSpeak(remembered.speak === true);
      } catch { /* Speech stays off if settings are unavailable. */ }
    }
    setVisible(true);
  }, [attemptId]);
  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), 4900);
    return () => clearTimeout(timer);
  }, [visible]);
  return visible ? <div className="eva-celebration">
    <TimerNotice notice={submitted} speak={speak} onDismiss={() => setVisible(false)} />
  </div> : null;
}
