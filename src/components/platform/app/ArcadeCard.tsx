import { Icon } from "../Icon";
import Link from "next/link";
import { brainGames, type GameId } from "@/shared/brain-games";

const exhibits: Record<GameId, string[]> = {
  sudoku: [..."1·3434·22·4343·1"],
  sequence: ["3", "7", "13", "?"],
  route: ["A", "→", "↓", "·", "·", "↓", "·", "·", "D"],
  memory: ["☾", "✧", "♢", "?"],
  focus: [..."◇◆◇◈◇◆◇◆◇"],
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
      aria-label={(done ? "View result for " : "Play ") + game.title}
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
      <span className="arcade-open" data-completed={done}>
        <Icon name={done ? "check" : "play"} size={15} />
        {done ? "View result" : "Play"}
      </span>
    </Link>
  );
}
