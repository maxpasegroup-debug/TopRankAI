import { KnightRouteReview } from "@/components/platform/app/KnightRouteReview";
import { GameTutorialButton } from "@/components/platform/app/GameTutorial";
import { ArcadeFocus } from "@/components/platform/app/ArcadeFocus";
import { lockedFeature } from "@/components/platform/app/SubscriptionPanel";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { GameAnswerReview, SymbolScanReview } from "@/components/platform/app/GameAnswerReview";
import { brainGames, isGame, isGameLevel, type GameAnswer } from "@/shared/brain-games";
import { brainDay } from "@/server/platform/studio-brain";
import { dailyGame } from "@/server/platform/daily-games";
import { requireStudyUser } from "@/server/platform/study-access";
import {
  DailyGame,
  GameClock,
} from "@/components/platform/app/DailyGame";
import { Icon, type IconName } from "@/components/platform/Icon";
import { prisma } from "@/server/db";
export default async function Page({
  params,
}: {
  params: Promise<{ game: string }>;
}) {
  const locked = await lockedFeature("Brain Studio");
  if (locked) return locked;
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
      select: { createdAt: true, gameDifficulty: true },
    }),
    prisma.brainGameResult.findUnique({
      where: { userId_day_game: { userId: user.id, day, game } },
    }),
  ]);
  if (!purchase && !result) redirect("/app/brain?play=" + game);
  const difficulty = isGameLevel(purchase?.gameDifficulty) ? purchase.gameDifficulty : "Easy";
  const { puzzle, answers } = dailyGame(day, game, difficulty);
  const review = Array.isArray(result?.answerReview) ? result.answerReview as unknown as GameAnswer[] : [];
  return (
    <main className={"game-room room-" + game} id="daily-board">
      <header className="game-toolbar">
        <Link className="game-back" href="/app/brain"><Icon name="arrow-left" size={16} />Brain Studio</Link>
        <time dateTime={day} className="game-date">{new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(day + "T12:00:00Z"))}</time>
        {purchase && (
          <GameClock
            serverNow={Date.now()}
            start={+purchase.createdAt}
            end={result ? +result.solvedAt : undefined}
          />
        )}
        <GameTutorialButton game={game} title={item.title} instructions={item.instructions} />
        <ArcadeFocus />
      </header>
      <section className="game-stage">
        <div className="game-intro">
          <Icon name={item.icon as IconName} size={34} />
          <small>{item.category} · {difficulty}</small>
          <h1>{item.title}</h1>
          {!result && <p>{puzzle.prompt}</p>}
        </div>
        {result ? (
          <div role="status" className="game-finished">
            <span className="game-award" aria-hidden="true"><Icon name="trophy" size={30} /></span>
            <h2>Round complete</h2>
            {game === "sequence" && <p className="result-sequence">
              {[...puzzle.cells.slice(0, -answers.length), ...answers].join(" · ")}
            </p>}
            {game === "knight" && <KnightRouteReview cells={puzzle.cells} columns={puzzle.columns} destinations={answers[0]} chosen={review[0]?.chosen} />}
            {game === "climb" && <p><strong>All {puzzle.cells.length} numbers found in order</strong></p>}
            {puzzle.skill && <p><strong>{item.title} solved</strong>{review[0] && <> · {review[0].chosen}</>}</p>}
            {!puzzle.skill && game !== "climb" && game !== "knight" && review.length > 0 && (game === "focus"
              ? <SymbolScanReview answer={review[0]} />
              : <GameAnswerReview answers={review} />)}
            <p>
              Your result counts towards your streak. Tomorrow brings a new
              board.
            </p>
            <Link className="arcade-primary" href="/app/brain">
              Choose another game
            </Link>
          </div>
        ) : (
          <DailyGame key={day + game} game={game} day={day} puzzle={puzzle} />
        )}
      </section>
    </main>
  );
}
