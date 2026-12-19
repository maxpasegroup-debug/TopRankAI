"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { EVA } from "@/components/eva/eva-companion";
import { clearSubmission, rememberSubmission } from "./TimerNotice";
import { GameClock } from "./GameClock";
import { useRankingDraft, type RankDraft } from "@/shared/use-ranking-draft";
import { saveSundayDraft, submitSunday } from "@/server/actions/weekly-exam";
import type { WeeklyQuestion } from "@/shared/sunday-exam";
export function SundayExam({
  day,
  draft,
  questions,
  learnerId, started, serverNow, legacyDraft,
}: {
  draft?: RankDraft;
  learnerId: string;
  started: number;
  serverNow: number;
  legacyDraft: boolean;
  day: string;
  questions: WeeklyQuestion[];
}) {
  const router = useRouter();
  const [reviewing, setReviewing] = useState(false);
  const { index, answers, change, saving, error, retry, flush } = useRankingDraft(draft, snapshot => saveSundayDraft(day, snapshot));
  const [message, setMessage] = useState(""),
    [busy, submit] = useTransition();
  const draftKey =
    "toprank:rank:" + learnerId + ":" + day + ":" + questions[0].id + (legacyDraft ? "" : ":" + started);
  const [loadedKey, setLoadedKey] = useState("");
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(draftKey);
      if (raw && !draft) {
        const draft = JSON.parse(raw);
        const restored = Object.fromEntries(
          questions.flatMap((q) =>
            q.choices.some((c) => c.id === draft.answers?.[q.id])
              ? [[q.id, draft.answers[q.id]]]
              : [],
          ),
        );
        const gap = questions.findIndex(q => !restored[q.id]);
        const position = Number.isInteger(draft.index) ? Math.max(0, Math.min(gap < 0 ? questions.length - 1 : gap, draft.index)) : 0;
        if (Object.keys(restored).length) change(position, restored);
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
    change(i, answers);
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
        const revision = await flush();
        if (revision === null) { clearSubmission(key); return; }
        const result = await submitSunday(day, answers, revision);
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
      {error ? <div role="alert" className="ranking-alert">
        <p>{error}</p>
        <button type="button" className="tp-btn tp-btn-ghost" onClick={retry}>Retry sync</button>
        <button type="button" className="tp-btn" onClick={() => window.location.reload()}>Reload saved test</button>
      </div> : <small aria-live="polite">{saving ? "Saving…" : "Synced across devices · Timer keeps running"}</small>}
      {reviewing ? <div className="studio-stack ranking-review">
        <h2>Submit your Ranking Test?</h2>
        <p>{questions.length - unanswered.length} answered · {unanswered.length} unanswered</p>
        <p>Your timer stops on submission. Each correct answer earns 1 point.</p>
        {message && <p className="ranking-alert" role="alert">{message}</p>}
        <div className="ranking-controls">
          <button className="tp-btn tp-btn-ghost" disabled={busy} onClick={() => setReviewing(false)}>Back to questions</button>
          <button className="tp-btn" disabled={busy || !!error} onClick={finish}>{busy ? "Submitting…" : "Submit Ranking Test"}</button>
        </div>
      </div> : <>
      <h3>{q.text}</h3>
      <div className="eva-choice-list">
        {q.choices.map(c => <button type="button" key={c.id} aria-pressed={answers[q.id] === c.id}
          disabled={busy || !!error || loadedKey !== draftKey} onClick={() => { change(index, { ...answers, [q.id]: c.id }); setMessage(""); }}>
          {c.text}
        </button>)}
      </div>
      {message && <p className="ranking-alert" role="alert">{message}</p>}
      {answers[q.id] && <button type="button" className="ranking-clear" disabled={busy} onClick={() => {
        const next = { ...answers };
        delete next[q.id];
        change(index, next);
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
