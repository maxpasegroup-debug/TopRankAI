"use client";
import { HintButton } from "./HintButton";
import {
  useActionState,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  startGame,
  finishGame,
  freezeBrainDay,
} from "@/server/actions/brain-games";
import { type GameId, type Puzzle } from "@/shared/brain-games";
import { MosaicBoard, LanternBoard } from "./TileBoards";
import { SudokuBoard } from "./SudokuBoard";
const tips: Record<GameId, string> = {
  lanterns:
    "Start with a line that needs four lamps. Use its intersection with the other lines to narrow your choices.",
  bridge:
    "Compare the first and last words. Change one of the two letters that differ, then check the clue.",
  hunt: "Locate the first letter. Check its eight neighbours for the second letter before tracing a straight line.",
  mosaic:
    "Match an outer corner first. Look at the positions of the two blank sides before checking the symbols.",
  knight:
    "Start with the four directions two squares away. For each, look one square to either side.",
  outlier:
    "Name the category shared by three words before selecting the exception.",
  mirror:
    "Count how far the starting tile is from the fold. Move that same distance on the opposite side.",
  cipher:
    "Decode the first letter slowly. The same shift applies to the rest of the word.",
  sprint:
    "For the last card, take one away from the total, halve it, then add one.",
  sudoku: "Select a square to see which numbers fit.",
  sequence:
    "Look at the gaps between neighbouring numbers. Compare how those gaps change.",
  route:
    "Tap the starting letter, then tap a neighbouring square for each direction.",
  memory: "Make a short story linking the words in their original order.",
  focus:
    "Tap each matching tile to mark it. Mark both target shapes and leave every other shape clear.",
  logic: "Subtract the second equation from the first to isolate the sun.",
};
export function GameClock({
  start,
  end,
  serverNow,
}: {
  start: number;
  end?: number;
  serverNow: number;
}) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (end) return;
    const entered = performance.now();
    setNow(serverNow);
    const id = setInterval(
      () => setNow(serverNow + performance.now() - entered),
      1000,
    );
    return () => clearInterval(id);
  }, [serverNow, end]);
  const s = Math.max(0, Math.floor(((end ?? now) - start) / 1000));
  return (
    <time className="game-clock" aria-label="Elapsed time">
      ◷ {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
    </time>
  );
}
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
    [hint, setHint] = useState(false),
    [covered, setCovered] = useState(false),
    [marked, setMarked] = useState<number[]>([]),
    [answers, setAnswers] = useState<string[]>(puzzle.labels.map(() => "")),
    [notice, setNotice] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const submitSolved = useCallback(() => form.current?.requestSubmit(), []);
  const wordLength = game === "bridge" ? 4 : puzzle.columns;
  function buildWord(next: number[]) {
    setMarked(next);
    setAnswer(0, next.map((index) => puzzle.rack![index]).join(""));
  }
  const setAnswer = (index: number, value: string) => {
    setAnswers((a) => a.map((v, i) => (index === i ? value : v)));
    setNotice("");
  };
  const mark = (i: number) => {
    if (game === "mirror" || game === "outlier") {
      setMarked([i]);
      setAnswer(0, puzzle.cells[i]);
      return;
    }
    if (game === "knight") {
      if (puzzle.cells[i] === "♞") return;
      const next = marked.includes(i)
        ? marked.filter((n) => n !== i)
        : [...marked, i];
      setMarked(next);
      setAnswer(
        0,
        next
          .map((n) => puzzle.cells[n])
          .sort()
          .join(""),
      );
      return;
    }
    if (game === "route" || game === "hunt") {
      const last = marked.at(-1);
      if (game === "hunt" && last !== undefined) {
        const dx = (i % 4) - (last % 4),
          dy = Math.floor(i / 4) - Math.floor(last / 4),
          first = marked[0],
          second = marked[1];
        if (
          marked.length >= 4 ||
          marked.includes(i) ||
          Math.max(Math.abs(dx), Math.abs(dy)) !== 1 ||
          (second !== undefined &&
            (dx !== (second % 4) - (first % 4) ||
              dy !== Math.floor(second / 4) - Math.floor(first / 4)))
        ) {
          setNotice(
            "Trace four adjacent letters in one straight line. Clear the path to try again.",
          );
          return;
        }
      }
      if (
        game === "route" &&
        last !== undefined &&
        Math.abs((i % 4) - (last % 4)) +
          Math.abs(Math.floor(i / 4) - Math.floor(last / 4)) !==
          1
      ) {
        setNotice("Move one square horizontally or vertically.");
        return;
      }
      setAnswer(0, [...marked, i].join("-"));
      setMarked([...marked, i]);
    } else if (game === "focus") {
      const next = marked.includes(i)
        ? marked.filter((n) => n !== i)
        : [...marked, i];
      setMarked(next);
      setAnswer(0, [...next].sort((a, b) => a - b).join("-"));
    }
  };
  return (
    <form
      ref={form}
      action={action}
      className="game-play"
      noValidate
      onSubmit={(e) => {
        const data = new FormData(e.currentTarget);
        if (
          puzzle.labels.some(
            (_, i) => !String(data.get("answer" + i) ?? "").trim(),
          )
        ) {
          e.preventDefault();
          setNotice(
            "Finish marking the board or choosing tiles before checking your solution.",
          );
        }
      }}
    >
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="game" value={game} />
      {game === "sudoku" ? (
        <SudokuBoard cells={puzzle.cells} onSolved={submitSolved} />
      ) : game === "lanterns" ? (
        <LanternBoard puzzle={puzzle} />
      ) : game === "mosaic" ? (
        <MosaicBoard pieces={puzzle.pieces!} />
      ) : (
        <>
          {(!puzzle.recall || !covered) && (
            <div
              className={"game-board puzzle-grid " + game}
              style={{
                gridTemplateColumns:
                  "repeat(" + puzzle.columns + ",minmax(0,1fr))",
              }}
            >
              {puzzle.cells.map((v, i) =>
                [
                  "focus",
                  "route",
                  "hunt",
                  "mirror",
                  "outlier",
                  "knight",
                ].includes(game) ? (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={marked.includes(i)}
                    onClick={() => mark(i)}
                  >
                    {v}
                  </button>
                ) : (
                  <span key={i} data-unknown={v === "?" || undefined}>
                    {v}
                  </span>
                ),
              )}
            </div>
          )}
          {(game === "route" || game === "hunt") && marked.length > 0 && (
            <div>
              <strong>Path </strong>
              {marked.map((i) => puzzle.cells[i]).join(" → ")}{" "}
              <button
                type="button"
                onClick={() => {
                  setMarked([]);
                  setAnswer(0, "");
                }}
              >
                Clear path
              </button>
            </div>
          )}
          {puzzle.recall && !covered ? (
            <button
              type="button"
              className="tp-btn"
              onClick={() => setCovered(true)}
            >
              I’m ready · Hide tiles
            </button>
          ) : puzzle.rack ? (
            <div className="arcade-letters">
              <div className="letter-slots" aria-label="Your word">
                {Array.from({ length: wordLength }, (_, i) => (
                  <span key={i}>{puzzle.rack![marked[i]] || "·"}</span>
                ))}
              </div>
              <div
                className="letter-rack"
                role="group"
                aria-label="Letter tiles"
              >
                {puzzle.rack.map((letter, i) => (
                  <button
                    type="button"
                    key={i}
                    disabled={
                      marked.includes(i) || marked.length === wordLength
                    }
                    onClick={() => buildWord([...marked, i])}
                  >
                    {letter}
                  </button>
                ))}
              </div>
              <button
                type="button"
                disabled={!marked.length}
                onClick={() => buildWord(marked.slice(0, -1))}
              >
                Undo letter
              </button>
            </div>
          ) : puzzle.choices ? (
            puzzle.labels.map((label, i) => (
              <fieldset key={label} className="arcade-picks">
                <legend>{label}</legend>
                {puzzle.choices![i].map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={answers[i] === value}
                    onClick={() => setAnswer(i, value)}
                  >
                    {value}
                  </button>
                ))}
              </fieldset>
            ))
          ) : null}
          {answers.map((value, i) => (
            <input key={i} type="hidden" name={"answer" + i} value={value} />
          ))}
        </>
      )}
      <div className="game-controls">
        {game !== "sudoku" && (
          <HintButton aria-expanded={hint} onClick={() => setHint((v) => !v)}>
            Hint
          </HintButton>
        )}
        {game !== "sudoku" && (!puzzle.recall || covered) && (
          <button className="tp-btn" disabled={pending}>
            {pending ? "Checking…" : "Check solution"}
          </button>
        )}
      </div>
      {hint && <p className="game-tip">{tips[game]}</p>}
      <p role="status">
        {notice ||
          (pending && game === "sudoku"
            ? "Board complete. Saving your result…"
            : message)}
      </p>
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

export function StartGame({ day, game }: { day: string; game: GameId }) {
  const [message, action, pending] = useActionState(startGame, "");
  return (
    <form action={action}>
      <input name="day" type="hidden" value={day} />
      <input name="game" type="hidden" value={game} />
      <button className="tp-btn" disabled={pending}>
        {pending ? "Opening…" : "Play · 1 credit"}
      </button>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
