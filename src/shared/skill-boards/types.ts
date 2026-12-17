import type { SkillGame } from "../skill-catalogue";

export type SkillBoard = {
  game: SkillGame;
  columns: number;
  cells: number[];
  goal: number[];
  art: string[];
  target: number;
  clue: string;
};
export type Turn = {
  cells: number[];
  picked: number[];
  done: boolean;
  message: string;
  weighing?: { left: number; right: number; tip: number };
};
export type Control = {
  face: string;
  label: string;
  active?: boolean;
  disabled?: boolean;
};
export type Playfield = {
  board: Control[];
  tools?: Control[];
  columns?: number;
  goal?: string;
  status?: string;
};
export const control = (
  face: string,
  label = face,
  active = false,
  disabled = false,
): Control => ({ face, label, active, disabled });
export const initialTurn = (board: SkillBoard): Turn => ({
  cells: [...board.cells],
  picked: [],
  done: false,
  message: "",
});
export function neighbours(index: number, width: number, length: number) {
  return [
    index - width,
    index + width,
    index % width ? index - 1 : -1,
    (index + 1) % width ? index + 1 : -1,
  ].filter((i) => i >= 0 && i < length);
}
export function swap(cells: number[], a: number, b: number) {
  const copy = [...cells];
  [copy[a], copy[b]] = [copy[b], copy[a]];
  return copy;
}
export const equal = (a: number[], b: number[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);
export const animals = [
  "🦊",
  "🐼",
  "🐸",
  "🦉",
  "🐧",
  "🐰",
  "🐢",
  "🐨",
  "🐳",
  "🦋",
  "🐝",
  "🐞",
];
export const animalNames: Record<string, string> = {
  "🦊": "fox",
  "🐼": "panda",
  "🦜": "parrot",
  "🐤": "chick",
  "🦆": "duck",
  "🦩": "flamingo",
  "🐸": "frog",
  "🦉": "owl",
  "🐧": "penguin",
  "🐰": "rabbit",
  "🐢": "turtle",
  "🐨": "koala",
  "🐳": "whale",
  "🦋": "butterfly",
  "🐝": "bee",
  "🐞": "ladybird",
};
export const animalLabel = (value: string) => animalNames[value] || value;
