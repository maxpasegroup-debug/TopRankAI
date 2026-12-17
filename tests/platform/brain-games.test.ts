import { describe, it, expect } from "vitest";
import { brainGames, gameLevels, offsetDay, brainStreak, sudokuSize } from "@/shared/brain-games";
import { dailyGame, reviewDailyGame } from "@/server/platform/daily-games";
import { sudokuSolutions } from "@/server/platform/sudoku";
import { field } from "@/shared/skill-boards/field";
import { initialTurn } from "@/shared/skill-boards/types";
import { inGameBundle } from "@/shared/skill-catalogue";
import { knightPaths } from "@/shared/knight-paths";

describe("daily Brain Studio games", () => {
  it("has 20 distinct collection games and a separate regular set", () => {
    expect(brainGames.filter(game => inGameBundle(game.id))).toHaveLength(20);
    expect(new Set(brainGames.map(game => game.id)).size).toBe(brainGames.length);
    expect(new Set(brainGames.map(game => game.instructions)).size).toBe(brainGames.length);
  });

  it.each(brainGames)("fills the displayed rows for $title on every level", game => {
    for (const level of gameLevels) {
      const { puzzle } = dailyGame("2026-12-18", game.id, level);
      const b = puzzle.skill;
      if (b?.game === "strings") {
        expect(b.cells.length % 2).toBe(0);
        expect(field(b, initialTurn(b)).board.every(tile=>tile.face)).toBe(true);
        continue;
      }
      const view = b && field(b, initialTurn(b));
      const count = view?.board.length ?? puzzle.cells.length;
      const width = view?.columns ?? puzzle.columns;
      expect(count % width).toBe(0);
      if (width > 1 && count > width) expect(count % 2).toBe(0);
      if (b?.game === "roost") {
        expect(count / width).toBe(2);
        expect(count).toBe(level === "Hard" ? 8 : 6);
      }
      if (puzzle.rack) expect(puzzle.rack.length % 2).toBe(0);
      for (const choices of puzzle.choices ?? []) expect(choices.length % 2).toBe(0);
    }
  });
  it("fills every row and column of the animal board with playable targets and distractors", () => {
    for (const level of gameLevels) {
      for (let d = 0; d < 45; d++) {
        const { puzzle, answers } = dailyGame(offsetDay("2026-12-16", d), "focus", level);
        expect(puzzle.columns % 2).toBe(0);
        expect(puzzle.cells.length).toBe(puzzle.columns ** 2);
        expect(new Set(puzzle.cells).size).toBe(4);
        const indices = answers[0].split("-").map(Number);
        expect(indices.every(index => puzzle.prompt.split(".")[0].includes(puzzle.cells[index]))).toBe(true);
      }
    }
  });
  it("shows legal shortest knight routes to every destination", () => {
    const paths = knightPaths(0, 5, 25);
    expect(paths.filter(path => path.length === 2).map(path => path[1])).toEqual([7, 11]);
    for (const [destination, path] of paths.entries()) {
      expect(path[0]).toBe(0);
      expect(path.at(-1)).toBe(destination);
      path.slice(1).forEach((to, i) => {
        const from = path[i];
        expect(Math.abs(to % 5 - from % 5) * Math.abs(Math.floor(to / 5) - Math.floor(from / 5))).toBe(2);
      });
    }
  });
  it.each(brainGames)("rotates $title across dates and difficulty changes", game => {
    let previous: string[] = [];
    for (let d = 0; d <= 35; d++) {
      const day = offsetDay("2026-12-16", d);
      const boards = gameLevels.map(level => {
        const { puzzle } = dailyGame(day, game.id, level);
        if (puzzle.skill) return JSON.stringify([puzzle.skill.cells, puzzle.skill.columns, puzzle.skill.goal, puzzle.skill.target]);
        if (game.id === "sudoku") {
          expect(sudokuSolutions(puzzle.cells.map(Number), puzzle.columns)).toBe(1);
          return puzzle.cells.map(cell => cell ? "1" : "0").join("");
        }
        if (game.id === "knight") return String(puzzle.cells.indexOf("♞"));
        return JSON.stringify([puzzle.cells, puzzle.prompt, puzzle.pieces, puzzle.rowTotals, puzzle.columnTotals]);
      });
      expect(boards.some(board => previous.includes(board))).toBe(false);
      previous = boards;
    }
  });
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
  it.each(gameLevels)("requires every Number Climb tile in ascending order on %s", level => {
    const day = "2026-12-18";
    const { puzzle, answers } = dailyGame(day, "climb", level);
    const indices = answers[0].split("-").map(Number);
    expect(indices.map(i => Number(puzzle.cells[i]))).toEqual(Array.from({length: puzzle.cells.length}, (_, i) => i + 1));
    const form = new FormData();
    for (const trail of [indices.slice(1), [...indices].reverse(), [...indices, indices[0]]]) {
      form.set("answer0", trail.join("-"));
      expect(reviewDailyGame(day, "climb", form, level)).toBeNull();
    }
    form.set("answer0", indices.join("-"));
    expect(reviewDailyGame(day, "climb", form, level)?.[0].correct).toBe(true);
  });
  it("returns the selected answer and key for a complete incorrect Number rhythm attempt", () => {
    const day = "2026-12-11";
    const { puzzle, answers } = dailyGame(day, "sequence");
    const form = new FormData();
    form.set("answer0", "999999");
    expect(reviewDailyGame(day, "sequence", form)).toBeNull();
    form.set("answer1", answers[1]);
    expect(reviewDailyGame(day, "sequence", form)).toEqual([
      { label: puzzle.labels[0], chosen: form.get("answer0"), expected: answers[0], correct: false },
      { label: puzzle.labels[1], chosen: answers[1], expected: answers[1], correct: true },
    ]);
    form.set("answer0", "not a number");
    expect(reviewDailyGame(day, "sequence", form)).toBeNull();
  });
});

describe("selected game difficulty", () => {
  it.each(gameLevels)("generates uniquely solvable Sudoku boards on %s", level => {
    const size = sudokuSize(level);
    for (let day = 0; day < 12; day++) {
      const { puzzle, answers } = dailyGame(offsetDay("2026-12-01", day), "sudoku", level);
      expect(puzzle.columns).toBe(size);
      expect(puzzle.cells).toHaveLength(size * size);
      expect(sudokuSolutions(puzzle.cells.map(Number), size)).toBe(1);
      const missing = [...answers];
      expect(sudokuSolutions(puzzle.cells.map(value => Number(value || missing.shift())), size)).toBe(1);
    }
  });
  it.each(brainGames)("grades the selected board for $title on every level", game => {
    const date = "2026-12-14";
    const shapes = new Set<string>();
    for (const level of gameLevels) {
      const { puzzle, answers } = dailyGame(date, game.id, level);
      expect(dailyGame(date, game.id, level).puzzle).toEqual(puzzle);
      const input = new FormData();
      answers.forEach((a, i) => input.set("answer" + i, a));
      const result = reviewDailyGame(date, game.id, input, level);
      expect(result?.length).toBe(answers.length);
      expect(result?.every(row => row.correct)).toBe(true);
      shapes.add(JSON.stringify(puzzle));
    }
    expect(shapes.size).toBe(3);
  });
});
