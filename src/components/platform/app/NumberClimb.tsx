"use client";

import { useEffect, useRef, useState } from "react";

export function NumberClimb({ cells, columns, onSolved, retry }: {
  cells: string[]; columns: number; onSolved: () => void; retry: boolean;
}) {
  const [trail, setTrail] = useState<number[]>([]);
  const [notice, setNotice] = useState("");
  const submitted = useRef(false);
  const next = trail.length + 1;
  const finished = trail.length === cells.length;
  useEffect(() => {
    if (finished && !submitted.current) {
      submitted.current = true;
      onSolved();
    }
  }, [finished, onSolved]);
  function pick(index: number) {
    if (Number(cells[index]) !== next) {
      setNotice("Look for " + next + " next.");
      return;
    }
    setNotice("");
    setTrail(previous => [...previous, index]);
  }
  return <div className="number-climb">
    <p role="status">{finished ? "Climb complete" : notice || "Find " + next} · {trail.length}/{cells.length}</p>
    <progress value={trail.length} max={cells.length} aria-label="Numbers found" />
    <div className="climb-grid" role="group" aria-label="Number board" style={{ gridTemplateColumns: "repeat(" + columns + ", minmax(0, 1fr))" }}>
      {cells.map((value, i) => <button type="button" key={value} disabled={Number(value) < next} onClick={() => pick(i)}>{value}</button>)}
    </div>
    <input type="hidden" name="answer0" value={finished ? trail.join("-") : ""} />
    {finished && retry && <button type="submit" className="tp-btn">Save completed climb</button>}
  </div>;
}
