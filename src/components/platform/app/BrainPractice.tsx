"use client";
import { useActionState, useEffect, useState } from "react";
import { GameClock } from "./DailyGame";
import { playChallenge } from "@/server/actions/studio-brain";
export function BrainPractice({
  day,
  serverNow,
  started,
  study,
  items,
}: {
  day: string;
  serverNow: number;
  started: number | null;
  study?: string;
  items: { prompt: string; choices: string[] }[];
}) {
  const [error, action, busy] = useActionState(playChallenge, ""),
    [covered, setCovered] = useState(false);
  const [answers, pick] = useState<string[]>([]);
  useEffect(() => {
    if (!started || !study) return;
    setCovered(false);
    const timer = setTimeout(
      () => setCovered(true),
      Math.min(8000, Math.max(0, started + 8000 - serverNow)),
    );
    return () => clearTimeout(timer);
  }, [started, study, serverNow]);
  return (
    <form action={action} className="studio-form">
      {started && <GameClock start={started} serverNow={serverNow} />}
      <input type="hidden" name="day" value={day} />
      {started &&
        (study && !covered ? (
          <p className="studio-memory">
            Remember this order
            <br />
            <strong>{study}</strong>
          </p>
        ) : (
          items.map((q, i) => (
            <fieldset className="arcade-picks" key={q.prompt}>
              <legend>{q.prompt}</legend>
              {q.choices.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={answers[i] === value}
                  onClick={() =>
                    pick((prev) => Object.assign([...prev], { [i]: value }))
                  }
                >
                  {value}
                </button>
              ))}
              <input
                type="hidden"
                name={"answer" + i}
                value={answers[i] || ""}
              />
            </fieldset>
          ))
        ))}
      {error && <p role="alert">{error}</p>}
      {(!study || !started || covered) && (
        <button
          className="tp-btn"
          disabled={busy || (!!started && items.some((_, i) => !answers[i]))}
        >
          {busy
            ? "Saving…"
            : started
              ? "Finish challenge"
              : "Start challenge · 1 credit"}
        </button>
      )}
    </form>
  );
}
