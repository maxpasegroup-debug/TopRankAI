import type { GameAnswer } from "@/shared/brain-games";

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
