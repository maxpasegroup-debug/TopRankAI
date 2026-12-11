"use client";
import { HintButton } from "./HintButton";
import { useEffect, useRef, useState } from "react";

const row = (i: number) => Math.floor(i / 4);
const column = (i: number) => i % 4;
const box = (i: number) =>
  Math.floor(row(i) / 2) * 2 + Math.floor(column(i) / 2);
const regions = [row, column, box];
export function SudokuBoard({
  cells,
  onSolved,
}: {
  cells: string[];
  onSolved: () => void;
}) {
  const [values, setValues] = useState([...cells]),
    [active, select] = useState(cells.findIndex((v) => !v)),
    [history, setHistory] = useState<string[][]>([]);
  const [tip, setTip] = useState("");
  const conflicts = new Set<number>(),
    paths = new Set<number>();
  for (const region of regions)
    for (let group = 0; group < 4; group++) {
      const indexes = values
          .map((_, i) => i)
          .filter((i) => region(i) === group),
        seen = new Map<string, number>();
      for (const i of indexes) {
        const value = values[i];
        if (!value) continue;
        if (seen.has(value)) {
          conflicts.add(i);
          conflicts.add(seen.get(value)!);
          indexes.forEach((n) => paths.add(n));
        } else seen.set(value, i);
      }
    }
  const complete = values.every(Boolean) && conflicts.size === 0;
  const reported = useRef(false);
  useEffect(() => {
    if (complete && !reported.current) {
      reported.current = true;
      onSolved();
    }
    if (!complete) reported.current = false;
  }, [complete, onSolved]);
  const related = (i: number) => regions.some((fn) => fn(i) === fn(active));
  function place(v: string) {
    if (cells[active] || values[active] === v) return;
    setHistory((prev) => [...prev.slice(-100), values]);
    setValues(values.map((old, i) => (i === active ? v : old)));
    setTip("");
  }
  function suggest() {
    const used = new Set(
      values.filter((v, i) => i !== active && related(i) && v),
    );
    const candidates = ["1", "2", "3", "4"].filter((n) => !used.has(n));
    setTip(
      candidates.length
        ? "Possible digits here: " + candidates.join(", ") + "."
        : "Check the marked row, column and box for repeats.",
    );
  }
  return (
    <div className="sudoku-play">
      <p>
        Choose an empty square, then tap a digit or type 1–4. Each two-by-two
        box has a heavy border. Your final correct move finishes the game.
      </p>
      <div
        className="sudoku-board"
        role="group"
        aria-label="Four by four Sudoku"
      >
        {values.map((v, i) => (
          <button
            key={i}
            type="button"
            aria-label={
              "Row " +
              (row(i) + 1) +
              ", column " +
              (column(i) + 1) +
              ", " +
              (v || "empty") +
              (conflicts.has(i) ? ", conflict" : "") +
              (cells[i] ? ", given" : "")
            }
            aria-pressed={active === i}
            data-box={box(i) % 3 === 0 ? "warm" : "cool"}
            data-peer={related(i) || undefined}
            data-path={paths.has(i) || undefined}
            data-conflict={conflicts.has(i) || undefined}
            data-active={i === active || undefined}
            data-given={!!cells[i] || undefined}
            onClick={() => {
              select(i);
              setTip("");
            }}
            onFocus={() => select(i)}
            onKeyDown={(e) => {
              if (/^[1-4]$/.test(e.key)) {
                e.preventDefault();
                place(e.key);
              } else if (["Backspace", "Delete"].includes(e.key)) {
                e.preventDefault();
                place("");
              } else if (
                ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
                  e.key,
                )
              ) {
                e.preventDefault();
                const next =
                  i +
                  ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[
                    e.key
                  ] ?? 0);
                (
                  e.currentTarget.parentElement?.children[next] as
                    | HTMLButtonElement
                    | undefined
                )?.focus();
              }
            }}
          >
            {v || "·"}
            {conflicts.has(i) && <sup>!</sup>}
          </button>
        ))}
      </div>
      {cells.map(
        (v, i) =>
          !v && (
            <input
              key={i}
              type="hidden"
              name={"answer" + cells.slice(0, i).filter((x) => !x).length}
              value={values[i]}
            />
          ),
      )}
      <div className="sudoku-pad">
        {["1", "2", "3", "4"].map((n) => (
          <button
            type="button"
            key={n}
            disabled={!!cells[active]}
            onClick={() => place(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="game-controls">
        <button
          type="button"
          disabled={!history.length}
          onClick={() => {
            setValues(history.at(-1)!);
            setHistory(history.slice(0, -1));
            setTip("");
          }}
        >
          Undo
        </button>
        <button
          type="button"
          disabled={!!cells[active]}
          onClick={() => place("")}
        >
          Erase
        </button>
        <HintButton
          disabled={!!cells[active]}
          aria-expanded={!!tip}
          onClick={() => (tip ? setTip("") : suggest())}
        >
          Cell hint
        </HintButton>
      </div>
      <p role="status">
        {conflicts.size
          ? "Repeated digit. Check the squares marked ! and the red line or box."
          : tip || "The shaded squares share the selected row, column or box."}
      </p>
    </div>
  );
}
