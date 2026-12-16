"use client";
import { useActionState, useEffect, useState } from "react";
import { RoundDeck } from "./ArcadeRounds";
import { GameClock } from "./DailyGame";
import { playChallenge } from "@/server/actions/studio-brain";
export function BrainPractice({
  day,
  retry = 0,
  serverNow,
  started,
  study,
  items,
}: {
  day: string;
  retry?: number;
  serverNow: number;
  started: number;
  study?: string;
  items: { prompt: string; choices: string[] }[];
}) {
  const [error, action, busy] = useActionState(playChallenge, ""),
    [covered, setCovered] = useState(false);
  const [answers, pick] = useState<string[]>(() => items.map(() => ""));
  useEffect(() => {
    if (!study) return;
    setCovered(false);
    const timer = setTimeout(
      () => setCovered(true),
      Math.min(8000, Math.max(0, started + 8000 - serverNow)),
    );
    return () => clearTimeout(timer);
  }, [started, study, serverNow]);
  return (
    <form action={action} className="studio-form game-play">
      <GameClock start={started} serverNow={serverNow} />
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="retry" value={retry} />
      {study && !covered ? (
          <p className="studio-memory">
            Remember this order
            <br />
            <strong>{study}</strong>
          </p>
        ) : (
          <RoundDeck labels={items.map((_, i) => "Round " + (i + 1))} prompts={items.map(q => q.prompt)}
            choices={items.map(q => q.choices)} answers={answers} choose={(index, value) =>
              pick(prev => prev.map((answer, i) => i === index ? value : answer))} />
        )}
      {answers.map((answer, index) => <input type="hidden" key={index} name={"answer" + index} value={answer} />)}
      {error && <p role="alert">{error}</p>}
      {(!study || covered) && (
        <button
          className="tp-btn"
          disabled={busy || items.some((_, i) => !answers[i])}
        >
          {busy ? "Saving…" : "Finish challenge"}
        </button>
      )}
    </form>
  );
}
