import { inGameBundle, gameBundleOperation } from "@/shared/skill-catalogue";
import { GameTutorialButton } from "@/components/platform/app/GameTutorial";
import { ArcadeFocus } from "@/components/platform/app/ArcadeFocus";
import { lockedFeature } from "@/components/platform/app/SubscriptionPanel";
import Link from "next/link";
import { redirect } from "next/navigation";
import { balance } from "@/server/platform/training-wallet";
import { getSubscription } from "@/server/platform/subscriptions";
import { rewardsWallet } from "@/server/platform/studio-rewards";
import { StudioHero } from "@/components/platform/app/StudioLayout";
import { requireStudyUser } from "@/server/platform/study-access";
import { dailyChallenge, challengeItems } from "@/server/platform/studio-brain";
import { GameAnswerReview } from "@/components/platform/app/GameAnswerReview";
import type { GameAnswer } from "@/shared/brain-games";
import { BrainPractice } from "@/components/platform/app/BrainPractice";
import { prisma } from "@/server/db";
import {
  AudioLibrary,
  AudioLibraryBanner,
} from "@/components/platform/app/AudioLibrary";
import { audioAvailability, getAudioPass } from "@/server/platform/audio-pass";
import { FreezeButton } from "@/components/platform/app/DailyGame";
import {
  brainGames,
  gameLevels,
  brainStreak,
  isGame,
  offsetDay,
} from "@/shared/brain-games";

import { brainDay } from "@/server/platform/studio-brain";
import { ArcadeCard } from "@/components/platform/app/ArcadeCard";
export const metadata = { title: "Brain Studio" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; game?: string; play?: string }>;
}) {
  const locked = await lockedFeature("Brain Studio");
  if (locked) return locked;
  const user = await requireStudyUser(),
    params = await searchParams,
    audio = params.view === "audio";
  if (isGame(params.game)) redirect("/app/brain/games/" + params.game);
  if (params.view === "challenge") return <main className="game-room room-memory"><header className="game-toolbar"><Link href="/app/brain">← Brain Studio</Link><GameTutorialButton game="challenge" title="Daily challenge" instructions="Answer all three prompts, then submit. In a memory round, study the words before they disappear."/><ArcadeFocus /></header><div className="game-stage"><Challenge userId={user.id}/></div></main>;
  const [pass, availability] = await Promise.all([
    getAudioPass(user.id),
    audioAvailability(user.id),
  ]);
  const banner = <AudioLibraryBanner expires={pass?.end} empty={availability.empty} canBuy={availability.canBuy} inside={audio} />;
  const recordings = audio && pass
    ? await prisma.studioRecording.findMany({
        where: { published: true, url: { not: "" } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          language: true,
          topic: true,
          thumbnailUrl: true,
          sessions:{where:{userId:user.id},select:{position:true,completedAt:true,lastPlayedAt:true}},
        },
      })
    : [];
  return (
    <div className="studio-stack">
      {audio ? (
        banner
      ) : (
        <StudioHero
          title="Brain"
          accent="studio"
          art="brain"
          description="Practise attention, recall and reasoning in a short daily session."
        />
      )}
      {audio && <Link href="/app/brain">← Brain Studio</Link>}
      {audio ? (
        pass && <AudioLibrary tracks={recordings} />
      ) : (
        <GameHub userId={user.id} launch={params.play} audioBanner={banner} />
      )}
    </div>
  );
}
async function Challenge({ userId }: { userId: string }) {
  const s = await dailyChallenge(userId);
  if (!s.startedAt && !s.finishedAt) redirect("/app/brain?play=challenge");
  const items = challengeItems(s);
  const previous = await prisma.brainSession.findMany({
      where: {
        userId,
        kind: s.kind,
        difficulty: s.difficulty,
        finishedAt: { not: null },
        day: { lt: s.day },
      },
      orderBy: { day: "desc" },
      take: 5,
    });
  return (
    <section className="studio-panel">
      <span className="studio-status">
        {s.day} · {gameLevels[s.difficulty - 1]}
      </span>
      <h2>{s.kind} challenge</h2>
      <p>
        Three prompts ·{" "}
        {s.kind === "Memory"
          ? "Read the word sequence for eight seconds and recall the positions."
          : "Work at your own pace."}
      </p>
      {s.finishedAt ? (
        <div>
        <p>
          <strong>{s.correct}/3 correct</strong> ·{" "}
          {Math.round((+s.finishedAt - Number(s.startedAt)) / 1000)} seconds. A
          fresh activity opens on your next study day.
        </p>
        {Array.isArray(s.answerReview) && <GameAnswerReview answers={s.answerReview as unknown as GameAnswer[]} />}
        </div>
      ) : s.startedAt ? (
        <BrainPractice
          day={s.day}
          serverNow={Date.now()}
          started={s.startedAt.getTime()}
          items={items.map(({prompt, choices}) => ({prompt, choices}))}
          study={
            s.startedAt && Date.now() < +s.startedAt + 8000
              ? items[0].study
              : undefined
          }
        />
      ) : null}
      <h3>Previous results at this level</h3>
      {previous.length ? (
        previous.map((p) => (
          <p key={p.day}>
            {p.day} · {p.correct}/3 correct
          </p>
        ))
      ) : (
        <p>
          Your next session of the same type and level will have a result to
          compare.
        </p>
      )}
    </section>
  );
}

async function GameHub({
  userId,
  launch,
  audioBanner,
}: {
  userId: string;
  launch?: string;
  audioBanner: React.ReactNode;
}) {
  const today = await brainDay(userId),
    yesterday = offsetDay(today, -1);
  const operationPrefix = "game/" + today + "/";
  const [played, games, sessions, freezes, sub, rewards, purchases, challenge, collection] = await Promise.all([
    prisma.brainGameResult.groupBy({ by: ["day"], where: { userId } }),
    prisma.brainGameResult.findMany({
      where: { userId, day: today },
      select: { game: true },
    }),
    prisma.brainSession.findMany({
      where: { userId, finishedAt: { not: null } },
      select: { day: true },
    }),
    prisma.brainFreeze.findMany({
      where: { userId },
      select: { day: true, cost: true },
    }),
    getSubscription(userId),
    rewardsWallet(userId),
    prisma.activityCharge.findMany({
      where: { userId, operation: { startsWith: operationPrefix } },
      select: { operation: true },
    }),
    prisma.brainSession.findUnique({
      where: { userId_day: { userId, day: today } },
      select: { startedAt: true, finishedAt: true },
    }),
    prisma.activityCharge.findUnique({where:{userId_operation:{userId, operation:gameBundleOperation}},select:{operation:true}}),
  ]);
  const days = new Set([...played, ...sessions, ...freezes].map((x) => x.day)),
    done = new Set(games.map((g) => g.game)),
    free = Math.max(0, 2 - freezes.filter((f) => !f.cost).length);
  const wallet = balance(sub);
  const credits = wallet.monthly + wallet.extra + rewards.available;
  const unlocked = new Set(purchases.map(p => p.operation.slice(operationPrefix.length)));
  const challengeState = challenge?.finishedAt ? "finished" : challenge?.startedAt ? "started" : "new";
  if (isGame(launch) && (done.has(launch) || unlocked.has(launch))) redirect("/app/brain/games/" + launch);
  if (launch === "challenge" && challengeState !== "new") redirect("/app/brain?view=challenge");

  function gameCard(game: (typeof brainGames)[number]) {
    const state = done.has(game.id) ? "finished" : unlocked.has(game.id) ? "started" : "new";
    return <ArcadeCard key={game.id} game={game} day={today} credits={credits}
      lockedBundle={!collection && inGameBundle(game.id) && state === "new"} state={state} initiallyOpen={launch === game.id}
    />;
  }
  return (
    <>
      <section
        className="brain-tiles brain-arcade-menu"
        aria-label="Daily games"
      >
        {brainGames.slice(0, 6).map(gameCard)}
      </section>
      {audioBanner}
      <div className="studio-columns">
        <section className="studio-panel">
          <h2>Today’s games</h2>
          <strong>
            {done.size} / {brainGames.filter(g=>collection || !inGameBundle(g.id) || done.has(g.id) || unlocked.has(g.id)).length} completed ·{" "}
            {brainStreak(days, today)} day streak
          </strong>
          <p>Finish a game or the daily challenge to keep your streak. </p>
        </section>
        <section className="studio-panel">
          <h2>Your credits</h2>
          <strong>
            {credits} credits
          </strong>{" "}
          <Link className="workspace-cta" href="/app/subscriptions#top-up">Top up credits</Link>
          <p>
            {free} of 2 free freezes left. Each additional freeze costs 50
            credits and covers one missed day.
          </p>
          {!days.has(yesterday) && days.has(offsetDay(today, -2)) && (
            <FreezeButton day={yesterday} cost={free ? 0 : 50} />
          )}
        </section>
      </div>
      <section className="studio-panel">
        <h2>More games &amp; reasoning tests</h2>
        <div className="extra-arcade">
          {brainGames.slice(6).filter(g => !inGameBundle(g.id)).map(gameCard)}
        </div>
      </section>
      <section className="studio-panel" id="game-collection">
        <h2>Brain Studio collection</h2>
        <p>{collection ? "Unlocked · 20 games. Your daily rounds are included." : "Unlock 20 games for 100 credits once. Preview any game before you buy."}</p>
        <div className="extra-arcade">{brainGames.filter(g=>inGameBundle(g.id)).map(gameCard)}</div>
      </section>
      <ArcadeCard state={challengeState} day={today} credits={credits} initiallyOpen={launch === "challenge"} />
    </>
  );
}
