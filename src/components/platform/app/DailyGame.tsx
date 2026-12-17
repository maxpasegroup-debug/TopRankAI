"use client";
import { knightLabel } from "@/shared/brain-games";
import { SkillPlayfield } from "./SkillPlayfield";
import { NumberClimb } from "./NumberClimb";
import { ArcadeRounds } from "./ArcadeRounds";
import { HintButton } from "./HintButton";
import {
  useActionState,
  useCallback,
  useRef,
  useState,
} from "react";
import {
  finishGame,
  freezeBrainDay,
} from "@/server/actions/brain-games";
import { type GameId, type Puzzle } from "@/shared/brain-games";
import { MosaicBoard, LanternBoard } from "./TileBoards";
import { SudokuBoard } from "./SudokuBoard";
const tips: Partial<Record<GameId, string>> = {
  climb: "Scan one ring of stars at a time, from the centre out.",
  lanterns:
    "Start with a line that needs every square lit. Use its intersection with the other lines to narrow your choices.",
  bridge:
    "Compare the first and last words. Change one of the two letters that differ, then check the clue.",
  hunt: "Locate the first letter. Check its eight neighbours for the second letter before tracing a straight line.",
  mosaic:
    "Match an outer corner first. Look at the positions of the two blank sides before checking the symbols.",
  knight:
    "Trace one jump at a time. A square first reached on an earlier jump does not belong to a later step.",
  outlier:
    "Name the category shared by the other words before selecting the exception.",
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
    "Tap each matching tile to mark it. Sweep the meadow from left to right for both animals.",
  logic: "Scale the equations until a symbol has matching coefficients, then subtract.",
};
const finishLabels: Partial<Record<GameId,string>> = {
  climb: "Finish climb", sudoku: "Finish board", lanterns: "Check lanterns", bridge: "Check word", hunt: "Check trail",
  mosaic: "Check mosaic", knight: "Check moves", outlier: "Check pick", mirror: "Check reflection",
  cipher: "Decode word", sprint: "Finish sprint", sequence: "Check rhythm", route: "Check route",
  memory: "Check recall", focus: "Check scan", logic: "Check balance",
};
const recallArt: Record<string,string> = {Pine:"🌲",Ink:"🖋️",Star:"⭐",Lake:"🏞️",Key:"🔑",Ruby:"💎",Moss:"🌿",Moon:"🌙",Pear:"🍐",Bell:"🔔"};
export { GameClock } from "./GameClock";
export function DailyGame({
  game,
  day,
  retry = 0,
  puzzle,
}: {
  game: GameId;
  day: string;
  retry?: number;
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
  const wordLength = game === "bridge" ? puzzle.cells[0].length : puzzle.columns;
  function buildWord(next: number[]) {
    setMarked(next);
    setAnswer(0, next.map((index) => puzzle.rack![index]).join(""));
  }
  const setAnswer = (index: number, value: string) => {
    setNotice("");
    setAnswers((a) => a.map((v, i) => (index === i ? value : v)));
    setNotice("");
  };
  const mark = (i: number) => {
    setNotice("");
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
        const dx = (i % puzzle.columns) - (last % puzzle.columns),
          dy = Math.floor(i / puzzle.columns) - Math.floor(last / puzzle.columns),
          first = marked[0],
          second = marked[1];
        if (
          marked.length >= puzzle.columns ||
          marked.includes(i) ||
          Math.max(Math.abs(dx), Math.abs(dy)) !== 1 ||
          (second !== undefined &&
            (dx !== (second % puzzle.columns) - (first % puzzle.columns) ||
              dy !== Math.floor(second / puzzle.columns) - Math.floor(first / puzzle.columns)))
        ) {
          setNotice(
            "Trace adjacent letters in one straight line. Clear the path to try again.",
          );
          return;
        }
      }
      if (
        game === "route" &&
        last !== undefined &&
        Math.abs((i % puzzle.columns) - (last % puzzle.columns)) +
          Math.abs(Math.floor(i / puzzle.columns) - Math.floor(last / puzzle.columns)) !==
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
            "Complete your selections before submitting.",
          );
        }
      }}
    >
      <input type="hidden" name="day" value={day} />
      <input type="hidden" name="retry" value={retry} />
      <input type="hidden" name="game" value={game} />
      {puzzle.skill ? <SkillPlayfield board={puzzle.skill}/> : game === "sudoku" ? (
        <SudokuBoard size={puzzle.columns} cells={puzzle.cells} onSolved={submitSolved} />
      ) : game === "climb" ? (
        <NumberClimb cells={puzzle.cells} columns={puzzle.columns} onSolved={submitSolved} retry={Boolean(message) && !pending} />
      ) : game === "lanterns" ? (
        <LanternBoard puzzle={puzzle} />
      ) : game === "mosaic" ? (
        <MosaicBoard columns={puzzle.columns} pieces={puzzle.pieces!} />
      ) : (
        <>
          {(!puzzle.choices || (puzzle.recall && !covered)) && (
            <div
              className={"game-board puzzle-grid " + game}
              data-fold={game === "mirror" ? (puzzle.prompt.includes("diagonal") ? "diagonal" : puzzle.prompt.includes("horizontal") ? "horizontal" : "vertical") : undefined}
              role="group" aria-label="Puzzle board"
              style={{
                gridTemplateColumns: game === "bridge" ? "1fr" :
                  "repeat(" + puzzle.columns + ",minmax(0,1fr))",
              }}
            >
              {game === "route" && <svg className="island-route" viewBox="0 0 400 400" aria-hidden="true">
                {Array.from({length:4}, (_,i)=><path key={i} d={"M50 "+(50+i*100)+"h300M"+(50+i*100)+" 50v300"} stroke="#c4f3df" strokeDasharray="4 8" strokeWidth="3"/>)}
                <polyline points={marked.map(i=>((i%4)*100+50)+","+(Math.floor(i/4)*100+50)).join(" ")} stroke="#ffd877" strokeWidth="8" strokeLinejoin="round" fill="none"/>
              </svg>}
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
                    disabled={game === "knight" && v === "♞"}
                    aria-label={game === "knight" && v === "♞" ? "Knight starts at " + knightLabel(i) : undefined}
                    aria-pressed={marked.includes(i)}
                    data-dark={game === "knight" && (Math.floor(i / puzzle.columns) + i) % 2 === 1 ? true : undefined}
                    data-origin={["mirror","route"].includes(game) && puzzle.prompt.startsWith("Start at " + v + ".") ? true : undefined}
                    data-trail={(game === "route" || game === "hunt") && marked.includes(i) ? marked.lastIndexOf(i) + 1 : undefined}
                    onClick={() => mark(i)}
                  >
                    {game==="route" && marked.at(-1)===i && <span className="sail" aria-hidden="true">⛵</span>}
                    {game === "focus" && ["fox","owl","frog","rabbit"].includes(v) ? <i className={"meadow-animal meadow-"+v} role="img" aria-label={v}/> : v}
                  </button>
                ) : (
                  <span key={i} data-unknown={v === "?" || undefined}>
                    {game === "memory" && <i aria-hidden="true" className="recall-object">{recallArt[v]}</i>}{v}
                  </span>
                ),
              )}
            </div>
          )}
          {(game === "route" || game === "hunt") && marked.length > 0 && (
            <div className="trail-readout">
              <strong>Trail · {marked.length} </strong>
              {marked.map((i) => puzzle.cells[i]).join(" → ")}{" "}
              <button type="button" onClick={() => {
                const remaining = marked.slice(0,-1);
                setMarked(remaining); setAnswer(0, remaining.join("-"));
              }}>Undo step</button>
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
          {(game === "focus" || game === "knight") && <p className="arcade-board-count" role="status">
            {marked.length} {marked.length === 1 ? "tile" : "tiles"} marked
          </p>}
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
                style={{ gridTemplateColumns: "repeat(" + puzzle.rack.length / 2 + ",minmax(0,1fr))" }}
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
            <ArcadeRounds game={game} puzzle={puzzle} answers={answers} choose={setAnswer} />
          ) : null}
          {answers.map((value, i) => (
            <input key={i} type="hidden" name={"answer" + i} value={value} />
          ))}
        </>
      )}
      {!puzzle.skill && <div className="game-controls">
        {game !== "sudoku" && (
          <HintButton aria-expanded={hint} onClick={() => setHint((v) => !v)}>
            Hint
          </HintButton>
        )}
        {game !== "sudoku" && game !== "climb" && (!puzzle.recall || covered) && (
          <button className="tp-btn" disabled={pending}>
            {pending ? "Checking…" : finishLabels[game]}
          </button>
        )}
      </div>}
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
