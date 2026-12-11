import { describe, it, expect } from "vitest";
import { brainGames, offsetDay, brainStreak } from "@/shared/brain-games";
import { dailyGame, reviewDailyGame } from "@/server/platform/daily-games";
describe("daily Brain Studio games", () => {
  it("shares the same daily boards and generates valid solutions", () => {
    for (let n = 0; n < 31; n++) {
      const date = offsetDay("2026-12-01", n);
      for (const game of brainGames) {
        const round = dailyGame(date, game.id);
        expect(dailyGame(date, game.id)).toEqual(round);
        expect(round.answers).toHaveLength(round.puzzle.labels.length);
        expect(round.answers.every(Boolean)).toBe(true);
      }
      const { puzzle, answers } = dailyGame(date, "sudoku");
      let i = 0;
      const solved = puzzle.cells.map((v) => v || answers[i++]);
      for (let k = 0; k < 4; k++) {
        expect(new Set(solved.slice(k * 4, k * 4 + 4)).size).toBe(4);
        expect(new Set(solved.filter((_, j) => j % 4 === k)).size).toBe(4);
        const x = (k % 2) * 2,
          y = Math.floor(k / 2) * 8;
        expect(new Set([0, 1, 4, 5].map((d) => solved[x + y + d])).size).toBe(
          4,
        );
      }
    }
  });
  it("counts yesterday until today is finished and does not bridge missed days", () => {
    const days = new Set(["2026-12-10", "2026-12-09", "2026-12-07"]);
    expect(brainStreak(days, "2026-12-11")).toBe(2);
    expect(brainStreak(days, "2026-12-12")).toBe(0);
    days.add("2026-12-08");
    expect(brainStreak(days, "2026-12-10")).toBe(4);
  });
});

describe("first game submission", () => {
  it("returns the selected answer and key for a complete incorrect Number rhythm attempt", () => {
    const day = "2026-12-11";
    const { puzzle, answers } = dailyGame(day, "sequence");
    const form = new FormData();
    form.set("answer0", puzzle.choices![0].find(value => value !== answers[0])!);
    expect(reviewDailyGame(day, "sequence", form)).toBeNull();
    form.set("answer1", answers[1]);
    expect(reviewDailyGame(day, "sequence", form)).toEqual([
      { label: puzzle.labels[0], chosen: form.get("answer0"), expected: answers[0], correct: false },
      { label: puzzle.labels[1], chosen: answers[1], expected: answers[1], correct: true },
    ]);
  });
});
