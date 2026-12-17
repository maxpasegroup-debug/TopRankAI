"use client";
import { Fragment, useState } from "react";
import type { Puzzle } from "@/shared/brain-games";
export function LanternBoard({ puzzle }: { puzzle: Puzzle }) {
  const [lit, setLit] = useState<number[]>([]);
  const rows = puzzle.rowTotals!,
    columns = puzzle.columnTotals!;
  function total(index: number, column: boolean) {
    const count = lit.filter(
      (i) => (column ? i % columns.length : Math.floor(i / columns.length)) === index,
    ).length;
    const target = (column ? columns : rows)[index];
    return (
      <strong
        aria-label={
          (column ? "Column " : "Row ") +
          (index + 1) +
          ": " +
          count +
          " of " +
          target
        }
        data-over={count > target || undefined}
      >
        {count}/{target}
      </strong>
    );
  }
  return (
    <>
      <div
        className="lantern-grid"
        style={{ gridTemplateColumns: "repeat(" + (columns.length + 1) + ",minmax(0,1fr))" }}
        role="group"
        aria-label="Lantern grid with row and column targets"
      >
        <span />
        {columns.map((_, i) => (
          <Fragment key={i}>{total(i, true)}</Fragment>
        ))}
        {rows.map((_, r) => (
          <Fragment key={r}>
            {total(r, false)}
            {columns.map((_, c) => {
              const index = r * columns.length + c,
                active = lit.includes(index);
              return (
                <button
                  key={c}
                  type="button"
                  aria-label={"Row " + (r + 1) + ", column " + (c + 1)}
                  aria-pressed={active}
                  onClick={() =>
                    setLit(
                      active ? lit.filter((i) => i !== index) : [...lit, index],
                    )
                  }
                >
                  {active ? "☀" : "·"}
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>
      <input
        type="hidden"
        name="answer0"
        value={puzzle.cells.filter((_, i) => lit.includes(i)).join("")}
      />
    </>
  );
}
type Piece = NonNullable<Puzzle["pieces"]>[number];
function Tile({ piece }: { piece: Piece }) {
  return (
    <span className="mosaic-piece">
      <i>{piece.top}</i>
      <i>{piece.right}</i>
      <i>{piece.bottom}</i>
      <i>{piece.left}</i>
      <b>{piece.name}</b>
    </span>
  );
}
export function MosaicBoard({ pieces, columns }: { pieces: Piece[]; columns: number }) {
  const [active, setActive] = useState(pieces[0].name);
  const [slots, setSlots] = useState(pieces.map(() => ""));
  const positions = pieces.length === 4 ? ["Top left", "Top right", "Bottom left", "Bottom right"] : pieces.map((_, i) => "R" + (Math.floor(i / columns) + 1) + " C" + (i % columns + 1));
  function place(index: number) {
    const next = slots.map((v, i) =>
      i === index ? active : v === active ? "" : v,
    );
    setSlots(next);
    setActive(pieces.find((p) => !next.includes(p.name))?.name ?? active);
  }
  return (
    <>
      <p className="arcade-board-count">{slots.filter(Boolean).length} / {slots.length} pieces placed</p>
      <div className="mosaic-shelf" style={{ gridTemplateColumns: "repeat(" + columns + ",minmax(0,1fr))" }} role="group" aria-label="Choose a piece">
        {pieces.map((p) => (
          <button
            key={p.name}
            type="button"
            aria-pressed={p.name === active}
            onClick={() => setActive(p.name)}
            aria-label={
              p.name +
              ", edges clockwise from top: " +
              [p.top, p.right, p.bottom, p.left]
                .map((x) => x || "blank")
                .join(", ")
            }
          >
            <Tile piece={p} />
          </button>
        ))}
      </div>
      <div className="mosaic-slots" style={{ gridTemplateColumns: "repeat(" + columns + ",minmax(0,1fr))" }} role="group" aria-label="Mosaic board">
        {slots.map((name, i) => {
          const piece = pieces.find((p) => p.name === name);
          return (
            <button
              type="button"
              key={i}
              aria-label={positions[i] + ": " + (name || "empty")}
              onClick={() => place(i)}
            >
              {piece ? <Tile piece={piece} /> : positions[i]}
            </button>
          );
        })}
      </div>
      <input
        type="hidden"
        name="answer0"
        value={slots.every(Boolean) ? slots.join("-") : ""}
      />
    </>
  );
}
