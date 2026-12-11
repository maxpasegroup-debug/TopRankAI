"use client";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { HintButton } from "./HintButton";

export function SudokuBoard({ cells, size, onSolved }: { cells: string[]; size: number; onSolved: () => void }) {
  const boxWidth = size === 4 ? 2 : 3, boxHeight = size / boxWidth;
  const digits = Array.from({ length: size }, (_, i) => String(i + 1));
  const row = (i: number) => Math.floor(i / size);
  const column = (i: number) => i % size;
  const box = (i: number) => Math.floor(row(i) / boxHeight) * (size / boxWidth) + Math.floor(column(i) / boxWidth);
  const [values, setValues] = useState([...cells]);
  const [active, select] = useState(cells.findIndex(v => !v));
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<string[][]>([]);
  const [tip, setTip] = useState("");
  const board = useRef<HTMLDivElement>(null), picker = useRef<HTMLDivElement>(null);
  const pickerId = useId();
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

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!board.current?.contains(target) && !picker.current?.contains(target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  function focusSquare(i: number) {
    (board.current?.children[i] as HTMLButtonElement | undefined)?.focus({ preventScroll: true });
  }
  function closePicker() { setOpen(false); focusSquare(active); }
  function place(value: string, index = active) {
    if (cells[index]) return;
    if (values[index] !== value) {
      setHistory(previous => [...previous.slice(-100), values]);
      setValues(previous => previous.map((old, i) => i === index ? value : old));
    }
    setTip("");
    setOpen(false);
    focusSquare(index);
  }
  function enterKey(event: KeyboardEvent, index: number) {
    if (digits.includes(event.key)) { event.preventDefault(); place(event.key, index); return true; }
    if (event.key === "Backspace" || event.key === "Delete") { event.preventDefault(); place("", index); return true; }
    if (event.key === "Escape") { event.preventDefault(); closePicker(); return true; }
    return false;
  }
  const related = (i: number) => row(i) === row(active) || column(i) === column(active) || box(i) === box(active);
  function suggest() {
    const used = new Set(values.filter((v, i) => i !== active && related(i) && v));
    const candidates = digits.filter(n => !used.has(n));
    setTip(candidates.length ? "Possible digits here: " + candidates.join(", ") + "." : "Check the marked row, column and box for repeats.");
  }
  return <div className="sudoku-play">
    <p className="sudoku-instructions">Tap an empty square and choose a digit, or type 1–{size}. Bold lines mark each {boxHeight} × {boxWidth} box. Your final correct move finishes the game.</p>
    <div className="sudoku-frame" data-size={size} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <div ref={board} className="sudoku-board" role="group" aria-label={size + " by " + size + " Sudoku"}
        style={{ gridTemplateColumns: "repeat(" + size + ", minmax(0, 1fr))" }}>
        {values.map((v, i) => <button key={i} type="button"
          aria-label={`Row ${row(i) + 1}, column ${column(i) + 1}, ${v || "empty"}${conflicts.has(i) ? ", conflict" : ""}${cells[i] ? ", given" : ""}`}
          aria-expanded={cells[i] ? undefined : i === active && open} aria-controls={!cells[i] && i === active && open ? pickerId : undefined}
          aria-pressed={active === i}
          data-box={(Math.floor(row(i) / boxHeight) + Math.floor(column(i) / boxWidth)) % 2 === 0 ? "warm" : "cool"}
          data-right={(column(i) + 1) % boxWidth === 0 && column(i) + 1 < size || undefined}
          data-bottom={(row(i) + 1) % boxHeight === 0 && row(i) + 1 < size || undefined}
          data-peer={related(i) || undefined} data-path={paths.has(i) || undefined} data-conflict={conflicts.has(i) || undefined}
          data-active={i === active || undefined} data-given={!!cells[i] || undefined}
          onFocus={() => { select(i); }}
          onClick={event => {
            select(i); setTip(""); setOpen(!cells[i]);
            if (!cells[i] && event.detail === 0) requestAnimationFrame(() => picker.current?.querySelector("button")?.focus());
          }}
          onKeyDown={event => {
            if (enterKey(event, i)) return;
            const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -size, ArrowDown: size };
            if (event.key in moves) { event.preventDefault(); setOpen(false); focusSquare(i + moves[event.key]); }
          }}>
          {v || <span aria-hidden="true" className="sudoku-dot">·</span>}{conflicts.has(i) && <sup>!</sup>}
        </button>)}
      </div>
      {open && !cells[active] && <div ref={picker} id={pickerId} className="sudoku-pad sudoku-picker" role="group"
        aria-label={`Choose a digit for row ${row(active) + 1}, column ${column(active) + 1}`}
        style={{left: `clamp(var(--picker-half), ${(column(active) + .5) * 100 / size}%, calc(100% - var(--picker-half)))`,
          ...(row(active) < size / 2 ? { top: `calc(${(row(active) + 1) * 100 / size}% + 4px)` } : { bottom: `calc(${(size - row(active)) * 100 / size}% + 4px)` }) }}
        onKeyDown={event => enterKey(event, active)}>
        {digits.map(n => <button type="button" key={n} aria-pressed={values[active] === n} onClick={() => place(n)}>{n}</button>)}
      </div>}
    </div>
    {cells.flatMap((v, i) => v ? [] : [i]).map((cell, n) => <input key={cell} type="hidden" name={"answer" + n} value={values[cell]}/>)}
    <div className="game-controls">
      <button type="button" disabled={!history.length} onClick={() => { setValues(history.at(-1)!); setHistory(history.slice(0, -1)); setTip(""); }}>Undo</button>
      <button type="button" disabled={!!cells[active] || !values[active]} onClick={() => place("")}>Erase</button>
      <HintButton disabled={!!cells[active]} aria-expanded={!!tip} onClick={() => tip ? setTip("") : suggest()}>Cell hint</HintButton>
    </div>
    <p role="status">{conflicts.size ? "Repeated digit. Check the squares marked ! and the red line or box." : tip || "Shading marks the selected row, column and box."}</p>
  </div>;
}
