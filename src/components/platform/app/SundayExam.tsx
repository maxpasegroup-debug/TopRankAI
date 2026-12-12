"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { EVA } from "@/components/eva/eva-companion";
import { clearSubmission, rememberSubmission } from "./TimerNotice";
import { GameClock } from "./GameClock";
import { submitSunday } from "@/server/actions/weekly-exam";
import type { WeeklyQuestion } from "@/shared/sunday-exam";
export function SundayExam({
  day,
  questions,
  learnerId, started, serverNow, legacyDraft,
}: {
  learnerId: string;
  started: number;
  serverNow: number;
  legacyDraft: boolean;
  day: string;
  questions: WeeklyQuestion[];
}) {
  const router = useRouter();
  const [reviewing, setReviewing] = useState(false);
  const [index, setIndex] = useState(0),
    [answers, setAnswers] = useState<Record<string, string>>({});
  const [message, setMessage] = useState(""),
    [busy, submit] = useTransition();
  const draftKey =
    "toprank:rank:" + learnerId + ":" + day + ":" + questions[0].id + (legacyDraft ? "" : ":" + started);
  const [loadedKey, setLoadedKey] = useState("");
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw) {
        const draft = JSON.parse(raw);
        const restored = Object.fromEntries(
          questions.flatMap((q) =>
            q.choices.some((c) => c.id === draft.answers?.[q.id])
              ? [[q.id, draft.answers[q.id]]]
              : [],
          ),
        );
        setAnswers(restored);
        if (Number.isInteger(draft.index)) {
          const gap = questions.findIndex(q => !restored[q.id]);
          setIndex(Math.max(0, Math.min(gap < 0 ? questions.length - 1 : gap, draft.index)));
        }
      }
    } catch {
      /* The sitting can continue when browser storage is unavailable. */
    }
    setLoadedKey(draftKey);
  }, [draftKey]); // The frozen paper is immutable for this key.
  useEffect(() => {
    if (loadedKey !== draftKey) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify({ index, answers }));
    } catch {
      /* Storage is optional. */
    }
  }, [draftKey, loadedKey, index, answers]);
  const q = questions[index];
  function move(i: number) {
    setIndex(i);
    setMessage("");
    document.getElementById("ranking-test")?.scrollIntoView({ behavior: "instant" });
  }
  const unanswered = questions.filter(question => !answers[question.id]);
  function next() {
    if (!answers[q.id]) { setMessage("Choose an answer before continuing."); return; }
    if (index < questions.length - 1) { move(index + 1); return; }
    if (unanswered.length) { move(questions.indexOf(unanswered[0])); setMessage("Choose an answer before submitting."); return; }
    setMessage(""); setReviewing(true);
  }
  function finish() {
    const key = "ranking/" + day + "/" + learnerId;
    submit(async () => {
      rememberSubmission(key);
      try {
        const result = await submitSunday(day, answers);
        if (!result.ok) {
          clearSubmission(key);
          setMessage(result.message);
          return;
        }
        try { sessionStorage.removeItem(draftKey); } catch { /* optional storage */ }
        router.replace("/app/rank#leaderboard");
      } catch {
        clearSubmission(key);
        setMessage("Couldn’t submit. Your answers are saved in this tab. Try again.");
      }
    });
  }
  return (
    <div className="studio-stack ranking-player">
      <div className="tp-row tp-gap-12">
        <EVA compact state={busy ? "working" : "listening"} />
        <b>{reviewing ? "Review submission" : `Question ${index + 1} of ${questions.length}`}</b>
        <GameClock start={started} serverNow={serverNow} />
      </div>
      {reviewing ? <div className="studio-stack ranking-review">
        <h2>Submit your Ranking Test?</h2>
        <p>{questions.length - unanswered.length} answered · {unanswered.length} unanswered</p>
        <p>Your timer stops on submission. Each correct answer earns 1 point.</p>
        {message && <p className="ranking-alert" role="alert">{message}</p>}
        <div className="ranking-controls">
          <button className="tp-btn tp-btn-ghost" disabled={busy} onClick={() => setReviewing(false)}>Back to questions</button>
          <button className="tp-btn" disabled={busy} onClick={finish}>{busy ? "Submitting…" : "Submit Ranking Test"}</button>
        </div>
      </div> : <>
      <h3>{q.text}</h3>
      <div className="eva-choice-list">
        {q.choices.map(c => <button type="button" key={c.id} aria-pressed={answers[q.id] === c.id}
          disabled={busy} onClick={() => { setAnswers({ ...answers, [q.id]: c.id }); setMessage(""); }}>
          {c.text}
        </button>)}
      </div>
      {message && <p className="ranking-alert" role="alert">{message}</p>}
      {answers[q.id] && <button type="button" className="ranking-clear" disabled={busy} onClick={() => {
        setAnswers(current => {
          const next = { ...current };
          delete next[q.id];
          return next;
        });
      }}>Clear answer</button>}
      <div className="ranking-controls">
        {index > 0 && (
          <button
            className="tp-btn tp-btn-ghost"
            disabled={busy}
            onClick={() => move(index - 1)}
          >
            Back
          </button>
        )}
        <button
          className="tp-btn"
          disabled={busy || loadedKey !== draftKey}
          onClick={next}
        >
          {index < questions.length - 1 ? "Next question" : "Review submission"}
        </button>
      </div>
      </>}
    </div>
  );
}
