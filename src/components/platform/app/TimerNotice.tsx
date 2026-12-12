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

function useEvaSpeech(text: string, speak: boolean) {
  useEffect(() => {
    if (!speak || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
    const speech = window.speechSynthesis;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-IN";
    let finished = false;
    utterance.onend = utterance.onerror = () => { finished = true; };
    speech.speak(utterance);
    return () => { if (!finished) speech.cancel(); };
  }, [text, speak]);
}

export function TimerNotice({ notice, onDismiss, speak }: {
  notice: TimerNoticeData;
  onDismiss: () => void;
  speak: boolean;
}) {
  useEvaSpeech(notice.title + ". " + notice.detail, speak);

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

// The server can redirect as soon as scoring finishes. Carry the speech
// preference through that navigation, but only celebrate a confirmed result.
export function rememberTimedSubmission(attemptId: string, speak: boolean) {
  try {
    sessionStorage.setItem("eva-timed-submit", JSON.stringify({ attemptId, speak }));
  } catch { /* The confirmation still works without browser storage. */ }
}

const confirmation = "Paper submitted!";

export function SubmissionCelebration({ attemptId, practiceVoice, children }: {
  attemptId?: string;
  practiceVoice?: boolean;
  children: ReactNode;
}) {
  const [phase, setPhase] = useState<"check" | "spoken" | "silent" | "done">(
    attemptId ? "check" : practiceVoice ? "spoken" : "silent",
  );

  useEffect(() => {
    if (phase !== "check") return;
    try {
      const remembered = JSON.parse(sessionStorage.getItem("eva-timed-submit") || "null");
      if (remembered?.attemptId !== attemptId) return setPhase("done");
      setPhase(remembered.speak === true ? "spoken" : "silent");
    } catch {
      setPhase("silent");
    }
  }, [attemptId, phase]);

  useEvaSpeech(confirmation, phase === "spoken");
  useEffect(() => {
    if (phase !== "silent" && phase !== "spoken") return;
    if (attemptId) {
      try { sessionStorage.removeItem("eva-timed-submit"); } catch { /* Storage disabled. */ }
    }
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
    <strong>{confirmation}</strong>
  </div>;
}
