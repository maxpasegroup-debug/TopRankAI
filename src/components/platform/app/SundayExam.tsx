"use client";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import { EVA } from "@/components/eva/eva-companion";
import {
  questionRevealFrame,
  questionRevealPlan,
} from "@/components/eva/assessment/question-reveal";
import { submitSunday } from "@/server/actions/weekly-exam";
import type { WeeklyQuestion } from "@/shared/sunday-exam";
export function SundayExam({
  day,
  questions,
  learnerId,
}: {
  learnerId: string;
  day: string;
  questions: WeeklyQuestion[];
}) {
  const router = useRouter();
  const [reviewing, setReviewing] = useState(false);
  const [index, setIndex] = useState(0),
    [answers, setAnswers] = useState<Record<string, string>>({}),
    [elapsed, tick] = useState(0);
  const [message, setMessage] = useState(""),
    [busy, submit] = useTransition();
  const draftKey =
    "toprank:rank:" + learnerId + ":" + day + ":" + questions[0].id;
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
        if (Number.isInteger(draft.index))
          setIndex(Math.max(0, Math.min(questions.length - 1, draft.index)));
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
  const q = questions[index],
    plan = useMemo(
      () =>
        questionRevealPlan(
          q.text,
          q.choices.map((c) => c.text),
        ),
      [q],
    );
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      tick(plan.total);
      return;
    }
    const start = performance.now();
    let frame = 0;
    function advance() {
      const dt = performance.now() - start;
      tick(dt);
      if (dt < plan.total) frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
    return () => cancelAnimationFrame(frame);
  }, [plan]);
  const reveal = questionRevealFrame(plan, elapsed);
  function move(i: number) {
    tick(0);
    setIndex(i);
    setMessage("");
  }
  const unanswered = questions.filter(question => !answers[question.id]);
  function finish() {
    submit(async () => {
      try {
        const result = await submitSunday(day, answers);
        if (!result.ok) {
          setMessage(result.message);
          return;
        }
        try { sessionStorage.removeItem(draftKey); } catch { /* optional storage */ }
        router.replace("/app/rank#leaderboard");
      } catch {
        setMessage("Couldn’t submit. Your answers are saved in this tab. Try again.");
      }
    });
  }
  if (reviewing) return (
    <div className="studio-stack ranking-review">
      <h2>Submit your Ranking Test?</h2>
      <p>{questions.length - unanswered.length} answered · {unanswered.length} unanswered</p>
      <p>Correct answers earn 1 point. Wrong and unanswered questions earn 0. Your submission is final.</p>
      {message && <p role="alert">{message}</p>}
      <div className="ranking-controls">
        <button className="tp-btn tp-btn-ghost" disabled={busy} onClick={() => {
          setReviewing(false);
          if (unanswered.length) move(questions.indexOf(unanswered[0]));
        }}>{unanswered.length ? "Review unanswered" : "Back to questions"}</button>
        <button className="tp-btn" disabled={busy} onClick={finish}>{busy ? "Submitting…" : "Submit Ranking Test"}</button>
      </div>
    </div>
  );
  return (
    <div className="studio-stack">
      <div className="tp-row tp-gap-12">
        <EVA
          compact
          state={busy ? "working" : reveal.complete ? "listening" : "speaking"}
        />
        <b>
          Question {index + 1} of {questions.length}
        </b>
      </div>
      <h3 aria-label={q.text}>{reveal.question}</h3>
      <div className="eva-choice-list">
        {q.choices.map(
          (c, i) =>
            reveal.choices[i] && (
              <button
                type="button"
                key={c.id}
                aria-pressed={answers[q.id] === c.id}
                disabled={!reveal.complete || busy}
                onClick={() => setAnswers({ ...answers, [q.id]: c.id })}
              >
                {reveal.choices[i]}
              </button>
            ),
        )}
      </div>
      {message && <p role="status">{message}</p>}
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
          onClick={() => index < questions.length - 1 ? move(index + 1) : setReviewing(true)}
        >
          {index < questions.length - 1 ? "Next question" : "Review submission"}
        </button>
      </div>
    </div>
  );
}
