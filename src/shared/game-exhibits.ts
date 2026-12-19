import type { GameId } from "./brain-games";
export const exhibits: Partial<Record<GameId, string[]>> = {
  climb: ["1", "✦", "2", "✦", "3", "✦"],
  sudoku: [..."1·3434·22·4343·1"],
  sequence: ["3", "7", "13", "?"],
  route: ["🏝️", "⛵", "🏝️"],
  memory: ["🔔", "🌲", "🍐", "?"],
  focus: ["🦊", "🐸", "🐰", "🦉", "🐸", "🐰", "🦉", "🦊", "🐸"],
  logic: ["☀", "☾"],
  knight: [..."··✧·♞·····✧··✧··"],
  outlier: ["Mint", "Sage", "Flute", "Dill"],
  mirror: ["◢", "◣", "◥", "◤"],
  cipher: ["M", "→", "P", "?"],
  sprint: ["×", "÷", "+", "−"],
  lanterns: [..."☀··☀☀·☀☀☀"],
  bridge: ["COLD", "C?RD", "CARD"],
  hunt: [..."WLKOMAIPHFVSTBQE"],
  mosaic: ["◢", "◣", "◥", "◤"],
};
