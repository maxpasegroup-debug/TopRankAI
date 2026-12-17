"use client";

import { useRef, useState } from "react";
import type { GameId, Puzzle } from "@/shared/brain-games";

type Props = { game: GameId; puzzle: Puzzle; answers: string[]; choose: (index: number, value: string) => void };

export function ArcadeRounds({ game, puzzle, answers, choose }: Props) {
  if (game === "sequence") return <div className="rhythm-track" role="group" aria-label="Number sequence">
    {puzzle.cells.map((value, i) => {
      const missing = i - (puzzle.cells.length - answers.length);
      return <label key={i} data-missing={missing >= 0}>
        <small>Beat {i + 1}</small>
        {missing < 0 ? <b>{value}</b> : <input type="text" inputMode="numeric" pattern="[0-9]*"
          aria-label={puzzle.labels[missing]} value={answers[missing]} autoComplete="off" placeholder="?"
          onKeyDown={e => { if (e.key === "Enter" && missing + 1 < answers.length) {
            e.preventDefault(); e.currentTarget.closest(".rhythm-track")?.querySelectorAll("input")[missing+1]?.focus();
          } }}
          onChange={e => { if (/^\d{0,8}$/.test(e.target.value)) choose(missing, e.target.value); }} />}
      </label>;
    })}
  </div>;
  return <>
    {game==="sprint" && <div className="sprint-field" role="img" aria-label={answers.filter(Boolean).length+" of 3 rounds answered"}>
      <svg viewBox="0 0 520 100" aria-hidden="true">
        <path d="M6 80Q118 14 224 56T514 32V100H6Z" fill="#527c59"/>
        <path d="M10 84H510" stroke="#bc7051" strokeWidth="30" strokeLinecap="round"/>
        <path d="M10 93H510" stroke="#f3c397" strokeDasharray="13 10" strokeWidth="3"/>
        {[1,2,3].map(i=><path key={i} d={"M"+(36+i*149)+" 70v28"} stroke="#ffead7" strokeWidth="4"/>)}
        <text x="465" y="60" fontSize="38">🏁</text>
        <g style={{transform:"translateX("+answers.filter(Boolean).length*144+"px)"}}><text x="6" y="78" fontSize="42">🏃</text></g>
      </svg>
    </div>}
    {game === "logic" && <div className="balance-clues" aria-label="Balance clues">
      {puzzle.cells.map(clue => <p key={clue} aria-label={clue}>{clue.split(" = ").map((side, i) =>
        <span key={i}>{i === 1 && <b aria-hidden="true"> = </b>}{side.replace(/suns?/g, "☀️").replace(/moons?/g,"🌙")}</span>)}</p>)}
    </div>}
    <RoundDeck labels={puzzle.labels} prompts={game === "sprint" ? puzzle.cells : puzzle.labels}
      choices={puzzle.choices!} answers={answers} choose={choose} remember={game === "memory"} />
  </>;
}

export function RoundDeck({labels, prompts, choices, answers, choose, remember = false}: {
  labels: string[]; prompts: string[]; choices: string[][]; answers: string[];
  choose: (index: number, value: string) => void; remember?: boolean;
}) {
  const [active, setActive] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const filled = answers.filter(Boolean).length;
  const title = prompts[active];
  function open(index: number) {
    setActive(index);
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }
  return <div className="arcade-rounds">
    <div className="round-track" data-count={labels.length} aria-label="Answer slots">
      {labels.map((label,i) => <button type="button" aria-label={label + (answers[i] ? ", " + answers[i] : ", empty")}
        aria-pressed={i===active} key={label} onClick={() => open(i)}>
        <small>{remember ? label : "Round " + (i+1)}</small><b>{answers[i] || "·"}</b>
      </button>)}
    </div>
    <h3 ref={heading} tabIndex={-1}>{title}</h3>
    <div className="round-answers" data-count={choices[active].length} role="group" aria-label={title}>
      {choices[active].map(value => <button type="button" key={value}
        aria-pressed={answers[active]===value} onClick={() => {
          choose(active, value);
          const next = answers.findIndex((answer, i) => i !== active && !answer);
          if (next >= 0) open(next);
        }}>{value}</button>)}
    </div>
    <small className="round-count" role="status">{filled} of {answers.length} filled</small>
  </div>;
}
