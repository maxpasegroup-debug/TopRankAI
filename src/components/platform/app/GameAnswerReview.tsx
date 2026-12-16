import type { GameAnswer } from "@/shared/brain-games";

export function SymbolScanReview({ answer }: { answer: GameAnswer }) {
  const coordinates = (value: string) => new Set(value.match(/R\d+C\d+/g) ?? []);
  const targets = coordinates(answer.expected);
  const marked = coordinates(answer.chosen);
  const missed = [...targets].filter(square => !marked.has(square));
  const extra = [...marked].filter(square => !targets.has(square));
  return (
    <div className="game-answer-review">
      <p><strong>{targets.size - missed.length} of {targets.size} target squares found</strong></p>
      {(missed.length > 0 || extra.length > 0) && <ul className="scan-differences">
        {missed.length > 0 && <li><strong>{missed.length === 1 ? "Missed square" : "Missed squares"}</strong><p>{missed.join(", ")}</p></li>}
        {extra.length > 0 && <li><strong>{extra.length === 1 ? "Extra square marked" : "Extra squares marked"}</strong><p>{extra.join(", ")}</p></li>}
      </ul>}
    </div>
  );
}

export function GameAnswerReview({ answers }: { answers: GameAnswer[] }) {
  return (
    <div className="game-answer-review">
      <p><strong>{answers.filter(row => row.correct).length} of {answers.length} correct</strong></p>
      <ol>
        {answers.map((row, index) => (
          <li key={index} data-correct={row.correct}>
            <div className="game-answer-heading"><strong>{row.label}</strong><span>{row.correct ? "Correct" : "Incorrect"}</span></div>
            <dl>
              <div><dt>Your answer</dt><dd>{row.chosen}</dd></div>
              <div><dt>Correct answer</dt><dd>{row.expected}</dd></div>
            </dl>
          </li>
        ))}
      </ol>
    </div>
  );
}
