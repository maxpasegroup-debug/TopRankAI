"use client";

import { useState } from "react";
import { knightLabel as letter } from "@/shared/brain-games";
import { knightPaths } from "@/shared/knight-paths";

export function KnightRouteReview({ cells, columns, destinations, chosen }: {
  cells: string[]; columns: number; destinations: string; chosen?: string;
}) {
  const start = cells.indexOf("♞");
  const targets = [...destinations];
  const [destination, setDestination] = useState(targets[0]);
  if (start < 0 || !destination) return null;
  const route = knightPaths(start, columns, cells.length)[cells.indexOf(destination)];
  if (!route?.length) return null;
  const marked = new Set(chosen?.match(/[A-Z0-9]/g));
  const points: string[] = [];
  route.forEach((cell, i) => {
    const x = cell % columns + 0.5, y = Math.floor(cell / columns) + 0.5;
    if (i) {
      const previous = route[i - 1];
      const px = previous % columns + 0.5, py = Math.floor(previous / columns) + 0.5;
      points.push(Math.abs(px - x) === 2 ? [x, py].join(",") : [px, y].join(","));
    }
    points.push([x, y].join(","));
  });
  return <section className="knight-review" aria-label="Knight routes">
    {chosen && <strong>{targets.filter(t => marked.has(t)).length} of {targets.length} destinations found</strong>}
    <p>Start at {letter(start)}. Select a highlighted destination to see a shortest route.</p>
    <div className="knight-map" style={{gridTemplateColumns:"repeat("+columns+",minmax(0,1fr))"}}>
      <svg aria-hidden="true" viewBox={`0 0 ${columns} ${Math.ceil(cells.length / columns)}`}>
        <polyline points={points.join(" ")} fill="none" stroke="currentColor" strokeWidth=".09" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      {cells.map((cell, i) => targets.includes(cell)
        ? <button key={i} type="button" aria-label={"Route to " + cell} aria-pressed={destination === cell} onClick={() => setDestination(cell)}><span>{cell}</span></button>
        : <div key={i} data-start={i === start}><span>{cell}</span></div>)}
    </div>
    <p aria-live="polite"><strong>{route.map(letter).join(" → ")}</strong> · {route.length - 1} {route.length === 2 ? "jump" : "jumps"}</p>
  </section>;
}
