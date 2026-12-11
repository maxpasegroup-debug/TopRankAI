"use client";
import { useActionState, useEffect, useState } from "react";
import { GameClock } from "./DailyGame";
import { playChallenge } from "@/server/actions/studio-brain";
export function BrainPractice({
  day,
  started,
  study,
  items,
}: {
  day: string;
  started: number | null;
  study?: string;
  items: { prompt: string; choices: string[] }[];
}) {
  const [error, action, busy] = useActionState(playChallenge, ""),
    [now, set] = useState(() => Date.now());
  const [answers, pick] = useState<string[]>([]);
  useEffect(() => {
    if (!started || !study) return;
    set(Date.now());
    const timer = setTimeout(
      () => set(Date.now()),
      Math.max(0, started + 8000 - Date.now()) + 50,
    );
    return () => clearTimeout(timer);
  }, [started, study]);
  return (
    <form action={action} className="studio-form">
      {started && <GameClock start={started} />}
      <input type="hidden" name="day" value={day} />
      {started &&
        (study && now < started + 8000 ? (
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
      {(!study || !started || now >= started + 8000) && (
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
