import { skillGames } from "./skill-catalogue";
import type { SkillBoard } from "./skill-boards/types";

export const brainGames = [
  {
    id: "sudoku",
    instructions: "Tap an empty square and type a digit. Use each digit once per row, column and outlined box. The completed grid submits automatically.",
    category: "Logical elimination",
    title: "Pocket Sudoku",
    detail: "Complete a number grid without repeating a digit.",
    icon: "layers",
  },
  {
    id: "sequence",
    instructions: "Follow the changing gaps between the numbers. Enter the missing beats on the track, then check your rhythm.",
    category: "Number patterns",
    title: "Number rhythm",
    detail: "Find two missing beats in a sequence.",
    icon: "pulse",
  },
  {
    id: "route",
    instructions: "Tap the starting letter, then follow the directions one square at a time. Your trail records each tap in order.",
    category: "Direction sense",
    title: "Coordinate trail",
    detail: "Navigate between islands using compass directions.",
    icon: "compass",
  },
  {
    id: "memory",
    instructions: "Study the tiles in order, then hide them. Choose the remembered tile for each position and check your answers.",
    category: "Ordered recall",
    title: "Recall tiles",
    detail: "Remember the order after the tiles disappear.",
    icon: "spark",
  },
  {
    id: "focus",
    instructions: "Find the two animals named above the board. Tap every matching animal, then check your scan. Tap again to undo a mark.",
    category: "Focus training",
    title: "Symbol scan",
    detail: "Spot both target animals in a meadow.",
    icon: "target",
  },
  {
    id: "logic",
    instructions: "Use the two equations to work out each symbol’s value. Choose one number for the sun and one for the moon.",
    category: "Algebraic reasoning",
    title: "Balance point",
    detail: "Deduce two weights from the clues.",
    icon: "chart",
  },
  {
    id: "knight",
    instructions: "Start at the knight. Easy asks for every destination one L-shaped jump away. Medium asks for two jumps and Hard for three. Count the shortest route to each square, then mark its landing square.",
    category: "Spatial logic",
    title: "Knight’s reach",
    detail: "Mark the destinations at the requested jump distance.",
    icon: "compass",
  },
  {
    id: "outlier",
    instructions: "All but one word share a category. Tap the word that does not belong, then check your choice.",
    category: "Verbal reasoning",
    title: "Odd word out",
    detail: "Choose the word outside the group.",
    icon: "book",
  },
  {
    id: "mirror",
    instructions: "Imagine folding the board along the marked line. Tap the square where the starting tile would land.",
    category: "Mental reflection",
    title: "Mirror map",
    detail: "Find the matching tile across a fold.",
    icon: "layers",
  },
  {
    id: "cipher",
    instructions: "Reverse the alphabet shift shown on the board. Tap letters in order to build the decoded word.",
    category: "Code breaking",
    title: "Cipher desk",
    detail: "Decode a word using a rotating alphabet.",
    icon: "pen",
  },
  {
    id: "sprint",
    instructions: "Solve each of the three short problems. Choose an answer tile for each, then check the set.",
    category: "Mental arithmetic",
    title: "Reasoning sprint",
    detail: "Work through three short quantitative problems.",
    icon: "target",
  },
  {
    id: "lanterns",
    instructions: "Tap squares to light or extinguish them. Match the number of lights in every row and column to the totals along the edges.",
    category: "Grid deduction",
    title: "Lantern grid",
    detail: "Light the squares using the totals on both edges.",
    icon: "layers",
  },
  {
    id: "bridge",
    instructions: "Build the missing middle word using the clue and the letter tiles. Each step must change exactly one letter in place.",
    category: "Word ladders",
    title: "Word bridge",
    detail: "Join two words by changing one letter at a time.",
    icon: "book",
  },
  {
    id: "hunt",
    instructions: "Find the target word along one straight line, including diagonals. Tap its letters in order to trace it.",
    category: "Word search",
    title: "Compass words",
    detail: "Trace a hidden word across the compass grid.",
    icon: "compass",
  },
  {
    id: "mosaic",
    instructions: "Tap a piece and a slot to place it. Match the symbols on touching edges and turn the blank edges toward the outside.",
    category: "Edge matching",
    title: "Mosaic seams",
    detail: "Fit the pieces together by matching their inner edges.",
    icon: "layers",
  },
  {
    id: "climb",
    title: "Star climb",
    category: "Visual attention",
    instructions: "Find 1 first, then tap each number in order. A wrong tap lets you try again. Connect the final star to finish your constellation.",
    detail: "Join numbered stars to draw a constellation.",
    icon: "target",
  },
  ...skillGames,
] as const;
export const gameLevels = ["Easy", "Medium", "Hard"] as const;
export type GameLevel = (typeof gameLevels)[number];
export function isGameLevel(value: unknown): value is GameLevel {
  return gameLevels.some(level => level === value);
}
export function sudokuSize(level: GameLevel) {
  return level === "Hard" ? 8 : level === "Medium" ? 6 : 4;
}
export function sudokuBoxWidth(size: number) {
  return size === 8 ? 4 : size === 4 ? 2 : 3;
}
export function knightLabel(index: number) {
  return "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[index];
}
export type GameId = (typeof brainGames)[number]["id"];
export function isGame(id: unknown): id is GameId {
  return brainGames.some((g) => g.id === id);
}
export type Puzzle = {
  skill?: SkillBoard;
  prompt: string;
  cells: string[];
  columns: number;
  labels: string[];
  recall?: boolean;
  choices?: string[][];
  rack?: string[];
  rowTotals?: number[];
  columnTotals?: number[];
  pieces?: {
    name: string;
    right?: string;
    left?: string;
    top?: string;
    bottom?: string;
  }[];
};
export function offsetDay(day: string, offset: number) {
  return new Date(Date.parse(day + "T12:00:00Z") + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function brainStreak(days: Set<string>, today: string) {
  let cursor = days.has(today) ? today : offsetDay(today, -1),
    n = 0;
  while (days.has(cursor)) {
    n++;
    cursor = offsetDay(cursor, -1);
  }
  return n;
}

export type GameAnswer = { label: string; chosen: string; expected: string; correct: boolean };
