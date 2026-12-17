"use client";

import { useEffect, useRef, useState } from "react";

// Each ring holds exactly the next layer of a square number (4, 12, 20, 28).
function star(i: number, columns: number) {
  const ring = Math.floor(Math.sqrt(i) / 2);
  const angle = (i - 4 * ring * ring) * Math.PI * 2 / (8 * ring + 4) + .3 * ring;
  const radius = (ring + .56) * 96 / columns;
  return { x: 50 + radius * Math.cos(angle), y: 50 + radius * Math.sin(angle) };
}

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
  const stars=cells.map((_,i)=>star(i,columns));
  return <div className="number-climb">
    <p role="status">{finished ? "Climb complete" : notice || "Find " + next} · {trail.length}/{cells.length}</p>
    <progress value={trail.length} max={cells.length} aria-label="Numbers found" />
    <div className="climb-grid" role="group" aria-label="Number constellation">
      <svg aria-hidden="true" viewBox="0 0 100 100">
        {stars.map(({x,y},i)=><circle key={i} cx={x} cy={y} r=".67" fill="#ffdfa1"/>)}
        <polyline points={trail.map(i=>stars[i].x+","+stars[i].y).join(" ")} stroke="#ffd879" strokeWidth=".58" fill="none"/>
      </svg>
      {cells.map((value, i) => <button type="button" key={value} style={{left:stars[i].x+"%",top:stars[i].y+"%",width:(68/columns)+"%"}} disabled={Number(value) < next} onClick={() => pick(i)}>{value}</button>)}
    </div>
    <input type="hidden" name="answer0" value={finished ? trail.join("-") : ""} />
    {finished && retry && <button type="submit" className="tp-btn">Save completed climb</button>}
  </div>;
}
