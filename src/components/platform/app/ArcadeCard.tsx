import Link from "next/link";
import { brainGames, type GameId } from "@/shared/brain-games";

const exhibits: Record<GameId, string[]> = {
  sudoku: ["2", "·", "3", "4"],
  sequence: ["3", "7", "13", "?"],
  route: ["A", "→", "↓", "D"],
  memory: ["☾", "✧", "♢", "?"],
  focus: ["◆", "◇", "◈", "◇"],
  logic: ["☀", "+", "☾", "="],
  knight: ["·", "♞", "·", "✦"],
  outlier: ["♧", "♤", "♧", "♧"],
  mirror: ["◢", "◣", "◥", "◤"],
  cipher: ["M", "→", "P", "?"],
  sprint: ["×", "÷", "+", "−"],
  lanterns: ["☀", "·", "·", "☀"],
  bridge: ["C", "O", "?", "D"],
  hunt: ["W", "A", "V", "E"],
  mosaic: ["◢", "◣", "◥", "◤"],
};
export function ArcadeCard({
  game,
  done,
}: {
  game: (typeof brainGames)[number];
  done: boolean;
}) {
  return (
    <Link
      href={"/app/brain/games/" + game.id}
      className={"arcade-card room-" + game.id}
    >
      <div className={"arcade-art art-" + game.id} aria-hidden="true">
        <div>
          {exhibits[game.id].map((v, i) => (
            <i key={i}>{v}</i>
          ))}
        </div>
      </div>
      <div className="arcade-caption">
        <small>{game.category}</small>
        <strong>{game.title}</strong>
        <p>{game.detail}</p>
      </div>
      <span className="arcade-open">{done ? "Completed ✓" : "Play →"}</span>
    </Link>
  );
}
