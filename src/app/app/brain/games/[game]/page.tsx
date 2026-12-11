import Link from "next/link";
import { notFound } from "next/navigation";
import { brainGames, isGame } from "@/shared/brain-games";
import { brainDay } from "@/server/platform/studio-brain";
import { dailyGame } from "@/server/platform/daily-games";
import { requireStudyUser } from "@/server/platform/study-access";
import {
  DailyGame,
  StartGame,
  GameClock,
} from "@/components/platform/app/DailyGame";
import { Icon, type IconName } from "@/components/platform/Icon";
import { prisma } from "@/server/db";
export default async function Page({
  params,
}: {
  params: Promise<{ game: string }>;
}) {
  const { game } = await params;
  if (!isGame(game)) notFound();
  const user = await requireStudyUser(),
    day = await brainDay(user.id),
    item = brainGames.find((g) => g.id === game)!;
  const [purchase, result] = await Promise.all([
    prisma.activityCharge.findUnique({
      where: {
        userId_operation: {
          userId: user.id,
          operation: "game/" + day + "/" + game,
        },
      },
      select: { createdAt: true },
    }),
    prisma.brainGameResult.findUnique({
      where: { userId_day_game: { userId: user.id, day, game } },
    }),
  ]);
  const { puzzle } = dailyGame(day, game);
  return (
    <main className={"game-room room-" + game} id="daily-board">
      <header className="game-toolbar">
        <Link href="/app/brain">← Brain Studio</Link>
        <span>{day}</span>
        {purchase && (
          <GameClock
            serverNow={Date.now()}
            start={+purchase.createdAt}
            end={result ? +result.solvedAt : undefined}
          />
        )}
      </header>
      <section className="game-stage">
        <div className="game-intro">
          <Icon name={item.icon as IconName} size={34} />
          <small>{item.category}</small>
          <h1>{item.title}</h1>
          <h2>How to play</h2>
          <p>{puzzle.prompt}</p>
        </div>
        {result ? (
          <div role="status" className="game-finished">
            <h2>Daily puzzle complete</h2>
            <p>
              Your result counts towards your streak. Tomorrow brings a new
              board.
            </p>
            <Link className="tp-btn" href="/app/brain">
              Choose another game
            </Link>
          </div>
        ) : purchase ? (
          <DailyGame key={day + game} game={game} day={day} puzzle={puzzle} />
        ) : (
          <div className="game-ticket">
            <p>
              One credit unlocks today’s board and all retries. The timer starts
              when you play.
            </p>
            <StartGame game={game} day={day} />
          </div>
        )}
      </section>
    </main>
  );
}
