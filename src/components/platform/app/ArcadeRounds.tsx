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
    {game === "logic" && <div className="balance-clues" aria-label="Balance clues">
      {puzzle.cells.map(clue => <p key={clue}>{clue.split(" = ").map((side, i) =>
        <span key={i}>{i === 1 && <b aria-hidden="true"> = </b>}{side}</span>)}</p>)}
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
    <div className="round-track" aria-label="Answer slots">
      {labels.map((label,i) => <button type="button" aria-label={label + (answers[i] ? ", " + answers[i] : ", empty")}
        aria-pressed={i===active} key={label} onClick={() => open(i)}>
        <small>{remember ? label : "Round " + (i+1)}</small><b>{answers[i] || "·"}</b>
      </button>)}
    </div>
    <h3 ref={heading} tabIndex={-1}>{title}</h3>
    <div className="round-answers" role="group" aria-label={title}>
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
