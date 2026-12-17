"use client";
import { useRef, useState, type CSSProperties } from "react";
import { field } from "@/shared/skill-boards/field";
import { playTurn, step } from "@/shared/skill-boards/rules";
import { initialTurn, type SkillBoard } from "@/shared/skill-boards/types";
import { Expedition, Pond, Tree, NightSky, Swarm } from "./LivingBoards";
import { SkillScene, SkillPiece } from "./SkillScene";
import "./skill-playfield.css";

function point(i: number, count: number) {
  const theta = (2 * Math.PI * i) / count - Math.PI / 2;
  return { x: 50 + 38 * Math.cos(theta), y: 50 + 38 * Math.sin(theta) };
}
export function SkillPlayfield({ board }: { board: SkillBoard }) {
  const swipe = useRef<{x:number; y:number} | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const turn = history.reduce(
    (t, i) => playTurn(board, t, i),
    initialTurn(board),
  );
  const view = field(board, turn),
    ring = board.game === "strings";
  const choose = (move: number) => {
    if (history.length < 3000 && playTurn(board, turn, move) !== turn)
      setHistory([...history, move]);
  };
  const ice = board.game === "ice";
  const directional = ice || board.game === "parcel" || board.game === "burrow";
  const scene = { board, turn, view, choose };
  const World = directional ? Expedition : board.game === "roost" ? Tree :
    board.game === "frogs" ? Pond : board.game === "fireflies" ? NightSky :
    board.game === "trio" ? Swarm : null;
  const steer = (direction:number) => {
    const move = ice ? board.cells.length + direction : step(turn.cells.indexOf(2), direction, board.columns, turn.cells.length);
    if (move >= 0) choose(move);
  };
  return (
    <section
      className={"skill-field skill-" + board.game}
      aria-label={directional ? "Game board. Use the arrow keys to move." : "Game board"}
      tabIndex={directional ? 0 : undefined}
      onKeyDown={directional ? e => {
        const dir = ["ArrowUp","ArrowRight","ArrowDown","ArrowLeft"].indexOf(e.key);
        if (dir < 0 || e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        steer(dir);
      } : undefined}
    >
      {view.goal && !["slide","domino"].includes(board.game) && <p className="skill-goal">{view.goal}</p>}
      <SkillScene board={board} turn={turn}/>
      <div
        onPointerDown={ice ? e => {
          e.currentTarget.setPointerCapture(e.pointerId);
          swipe.current = {x:e.clientX,y:e.clientY};
        } : undefined}
        onPointerCancel={() => { swipe.current = null; }}
        onPointerUp={ice ? e => {
          if (!swipe.current) return;
          const dx=e.clientX-swipe.current.x, dy=e.clientY-swipe.current.y;
          swipe.current = null;
          if (Math.max(Math.abs(dx),Math.abs(dy)) < 18) return;
          steer(Math.abs(dx)>Math.abs(dy) ? (dx>0?1:3) : (dy>0?2:0));
        } : undefined}
        className={World ? "stage-world" : "skill-grid" + (ring ? " skill-ring" : "")}
        style={{ "--columns": view.columns || board.columns } as CSSProperties}
      >
        {World ? <World {...scene}/> : <>
        {ring && (
          <svg aria-hidden="true" viewBox="0 0 100 100">
            {turn.cells.slice(1).map((_, i) => {
              const from = point(turn.cells.indexOf(i), turn.cells.length),
                to = point(turn.cells.indexOf(i + 1), turn.cells.length);
              return (
                <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} />
              );
            })}
          </svg>
        )}
        {view.board.map((tile, i) => {
          const p = ring ? point(i, view.board.length) : null;
          const style = p
            ? { left: p.x + "%", top: p.y + "%" }
            : board.game === "flipstack"
              ? { width: 45 + (50 * turn.cells[i]) / turn.cells.length + "%" }
              : undefined;
          return (
            <button
              key={i}
              type="button"
              data-move={i}
              data-tone={board.game==="flood" ? turn.cells[i] : undefined}
              data-dark={board.game==="queens" && (Math.floor(i / board.columns)+i)%2===1 ? true : undefined}
              aria-label={tile.label}
              aria-pressed={tile.active}
              disabled={tile.disabled || turn.done}
              style={style}
              onClick={() => choose(i)}
            >
              <SkillPiece board={board} turn={turn} i={i} face={tile.face}/>
            </button>
          );
        })}
        </>}
      </div>
      {view.tools && (
        <div className="skill-tools">
          {view.tools.map((tool, i) => (
            <button
              type="button"
              key={tool.label}
              data-move={board.cells.length + i}
              aria-label={tool.label}
              aria-pressed={tool.active}
              disabled={tool.disabled || turn.done}
              onClick={() => choose(board.cells.length + i)}
            >
              {tool.face}
            </button>
          ))}
        </div>
      )}
      {(turn.done || turn.message || view.status) && (
        <div className="skill-feedback" role="status">
          {turn.done
            ? "Goal reached. Save your round."
            : turn.message || view.status}
        </div>
      )}
      <input
        type="hidden"
        name="answer0"
        value={turn.done ? history.join("-") : ""}
      />
      <div className="skill-actions">
        <button
          type="button"
          disabled={!history.length}
          onClick={() => setHistory(history.slice(0, -1))}
        >
          ↶ Undo
        </button>
        <button
          type="button"
          disabled={!history.length}
          onClick={() => setHistory([])}
        >
          Restart
        </button>
        <button type="submit" className="tp-btn" disabled={!turn.done}>
          Save round
        </button>
      </div>
    </section>
  );
}
