"use client";
import { useActionState, useState } from "react";
import { finishGame, freezeBrainDay } from "@/server/actions/brain-games";
import { type GameId, type Puzzle } from "@/shared/brain-games";
export function DailyGame({
  game,
  day,
  puzzle,
}: {
  game: GameId;
  day: string;
  puzzle: Puzzle;
}) {
  const [message, action, pending] = useActionState(finishGame, ""),
    [covered, setCovered] = useState(false);
  let blank = 0;
  return (
    <form action={action} className="studio-stack">
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="game" value={game} />
      <p>{puzzle.prompt}</p>
      {(!covered || !puzzle.recall) && (
        <div
          className={"puzzle-grid " + game}
          style={{
            gridTemplateColumns: "repeat(" + puzzle.columns + ",minmax(0,1fr))",
          }}
        >
          {puzzle.cells.map((v, i) =>
            v ? (
              <span key={i}>{v}</span>
            ) : (
              <input
                key={i}
                name={"answer" + blank}
                aria-label={puzzle.labels[blank++]}
                required
                autoComplete="off"
                inputMode="numeric"
                pattern="[1-4]"
                maxLength={1}
              />
            ),
          )}
        </div>
      )}
      {puzzle.recall && !covered ? (
        <button
          className="tp-btn"
          type="button"
          onClick={() => setCovered(true)}
        >
          Cover the tiles
        </button>
      ) : (
        <>
          {game !== "sudoku" && (
            <div className="puzzle-answers">
              {puzzle.labels.map((s, i) => (
                <label className="tp-field" key={s}>
                  {s}
                  <input
                    className="tp-input"
                    required
                    autoComplete="off"
                    name={"answer" + i}
                    maxLength={20}
                  />
                </label>
              ))}
            </div>
          )}
          <button className="tp-btn" disabled={pending}>
            {pending ? "Checking…" : "Check solution"}
          </button>
        </>
      )}
      {message && <p role="status">{message}</p>}
    </form>
  );
}
export function FreezeButton({ day, cost }: { day: string; cost: number }) {
  const [message, action, pending] = useActionState(freezeBrainDay, "");
  return (
    <form action={action}>
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="cost" value={cost} />
      <button className="tp-btn tp-btn-soft" disabled={pending}>
        Protect yesterday · {cost ? cost + " credits" : "Free"}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
