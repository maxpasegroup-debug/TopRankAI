"use client";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { sudokuBoxWidth } from "@/shared/brain-games";
import { HintButton } from "./HintButton";

export function SudokuBoard({ cells, size, onSolved }: { cells: string[]; size: number; onSolved: () => void }) {
  const boxWidth = sudokuBoxWidth(size), boxHeight = size / boxWidth;
  const digits = Array.from({ length: size }, (_, i) => String(i + 1));
  const row = (i: number) => Math.floor(i / size);
  const column = (i: number) => i % size;
  const box = (i: number) => Math.floor(row(i) / boxHeight) * (size / boxWidth) + Math.floor(column(i) / boxWidth);
  const [values, setValues] = useState([...cells]);
  const [active, select] = useState(cells.findIndex(v => !v));
  const [history, setHistory] = useState<string[][]>([]);
  const [tip, setTip] = useState("");
  const board = useRef<HTMLDivElement>(null);
  const conflicts = new Set<number>(), paths = new Set<number>();
  for (const region of [row, column, box]) {
    for (let group = 0; group < size; group++) {
      const indexes = values.flatMap((_, i) => region(i) === group ? [i] : []);
      const seen = new Map<string, number>();
      for (const i of indexes) {
        const value = values[i];
        if (!value) continue;
        if (seen.has(value)) {
          conflicts.add(i);
          conflicts.add(seen.get(value)!);
          indexes.forEach(n => paths.add(n));
        } else seen.set(value, i);
      }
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

  function focusSquare(index: number) {
    board.current?.children[index]?.querySelector("input")?.focus({ preventScroll: true });
  }
  function place(value: string, index = active) {
    if (cells[index]) return;
    if (values[index] !== value) {
      setHistory(previous => [...previous.slice(-100), values]);
      setValues(previous => previous.map((old, i) => i === index ? value : old));
    }
    setTip("");
    focusSquare(index);
  }
  function enterKey(event: KeyboardEvent, index: number) {
    if (digits.includes(event.key)) { event.preventDefault(); place(event.key, index); return true; }
    if (event.key === "Backspace" || event.key === "Delete") { event.preventDefault(); place("", index); return true; }
    if (event.key === "Enter") { event.preventDefault(); return true; }
    return false;
  }
  const related = (i: number) => row(i) === row(active) || column(i) === column(active) || box(i) === box(active);
  function suggest() {
    const used = new Set(values.filter((v, i) => i !== active && related(i) && v));
    const candidates = digits.filter(n => !used.has(n));
    setTip(candidates.length ? "Possible digits here: " + candidates.join(", ") + "." : "Check the marked row, column and box for repeats.");
  }
  return <div className="sudoku-play">
    <p className="sudoku-instructions">Type 1–{size} in an empty square. To change one of your answers, tap it and type its replacement. Bold lines mark each {boxHeight} × {boxWidth} box. Your final correct move finishes the game.</p>
    <div className="sudoku-frame" data-size={size}>
      <div ref={board} className="sudoku-board" role="group" aria-label={size + " by " + size + " Sudoku"}
        style={{ gridTemplateColumns: "repeat(" + size + ", minmax(0, 1fr))" }}>
        {values.map((v, i) => <label className="sudoku-square" key={i}
          data-box={(Math.floor(row(i) / boxHeight) + Math.floor(column(i) / boxWidth)) % 2 === 0 ? "warm" : "cool"}
          data-right={(column(i) + 1) % boxWidth === 0 && column(i) + 1 < size || undefined}
          data-bottom={(row(i) + 1) % boxHeight === 0 && row(i) + 1 < size || undefined}
          data-peer={related(i) || undefined} data-path={paths.has(i) || undefined} data-conflict={conflicts.has(i) || undefined}
          data-active={i === active || undefined} data-given={!!cells[i] || undefined}
        >
          <input type="text" value={v} readOnly={!!cells[i]} inputMode={cells[i] ? "none" : "numeric"}
            autoComplete="off" spellCheck={false} placeholder="·"
            aria-label={"Row " + (row(i) + 1) + ", column " + (column(i) + 1) + (cells[i] ? ", given" : "")}
            aria-invalid={conflicts.has(i)}
            onFocus={event => { select(i); setTip(""); event.currentTarget.select(); }}
            onClick={event => event.currentTarget.select()}
            onChange={event => {
              const value = event.currentTarget.value;
              // Mobile keyboards can insert a digit after the old one without firing keydown.
              const inserted = (event.nativeEvent as InputEvent).data;
              if (value === "" || digits.includes(value)) place(value, i);
              else if (inserted && digits.includes(inserted)) place(inserted, i);
            }}
            onKeyDown={event => {
              if (enterKey(event, i)) return;
              const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -size, ArrowDown: size };
              if (event.key in moves) { event.preventDefault(); focusSquare(i + moves[event.key]); }
            }} />
          {conflicts.has(i) && <sup aria-hidden="true">!</sup>}
        </label>)}
      </div>
    </div>
    {cells.flatMap((v, i) => v ? [] : [i]).map((cell, n) => <input key={cell} type="hidden" name={"answer" + n} value={values[cell]}/>)}
    <div className="game-controls">
      <small>{values.filter((value, i) => value && !cells[i]).length} / {cells.filter(value => !value).length} squares filled</small>
      <button type="button" disabled={!history.length} onClick={() => { setValues(history.at(-1)!); setHistory(history.slice(0, -1)); setTip(""); }}>Undo</button>
      <button type="button" disabled={!!cells[active] || !values[active]} onClick={() => place("")}>Erase</button>
      <HintButton disabled={!!cells[active]} aria-expanded={!!tip} onClick={() => tip ? setTip("") : suggest()}>Cell hint</HintButton>
    </div>
    <p role="status">{conflicts.size ? "Repeated digit. Check the squares marked ! and the red line or box." : tip || "Shading marks the selected row, column and box."}</p>
  </div>;
}
