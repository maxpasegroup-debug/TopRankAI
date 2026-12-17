import { Icon } from "@/components/platform/Icon";
import { GameRetry } from "@/components/platform/app/GameRetry";
import { latestRetry } from "@/server/platform/brain-retry";
import { AssessmentUpgrade } from "@/components/platform/app/TrainingWallet";
import { checkoutOptions } from "@/server/platform/checkout-options";
import { getProSubscription } from "@/server/platform/pro";
import { inGameBundle, gameBundleOperation, gameBundlePrice } from "@/shared/skill-catalogue";
import { GameTutorialButton } from "@/components/platform/app/GameTutorial";
import { ArcadeFocus } from "@/components/platform/app/ArcadeFocus";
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
  const user = await requireStudyUser(),
    params = await searchParams,
    audio = params.view === "audio";
  if (isGame(params.game)) redirect("/app/brain/games/" + params.game);
  if (params.view === "challenge") return <main className="game-room room-memory"><header className="game-toolbar"><Link href="/app/brain">← Brain Studio</Link><GameTutorialButton game="challenge" title="Daily challenge" instructions="Answer all three prompts, then submit. In a memory round, study the words before they disappear."/><ArcadeFocus /></header><div className="game-stage"><Challenge userId={user.id}/></div></main>;
  const membership=await getProSubscription(user.id);
  const pro=membership?.plan==="PRO_MONTHLY";
  const [pass, availability, checkout] = await Promise.all([
    pro ? getAudioPass(user.id) : null,
    audioAvailability(user.id),
    pro ? null : checkoutOptions(user.id),
  ]);
  const upgrade=checkout && <AssessmentUpgrade {...checkout} current={membership ? "STANDARD_MONTHLY" : ""} offer="PRO_MONTHLY" brainOffer />;
  const banner = <AudioLibraryBanner upgrade={upgrade} pro={pro} expires={pass?.end} empty={availability.empty} canBuy={pro && availability.canBuy} inside={audio} />;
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
        <GameHub upgrade={upgrade} pro={pro} userId={user.id} launch={params.play} audioBanner={banner} />
      )}
    </div>
  );
}
async function Challenge({ userId }: { userId: string }) {
  const first = await dailyChallenge(userId);
  const retry = first.finishedAt ? await latestRetry({ userId, day: first.day, game: "challenge" }) : null;
  const s = retry ? {
    ...first, startedAt: retry.startedAt, finishedAt: retry.finishedAt,
    answerReview: retry.answerReview,
    correct: Array.isArray(retry.answerReview)
      ? (retry.answerReview as unknown as GameAnswer[]).filter(answer => answer.correct).length : null,
  } : first;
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
        {s.day} · {gameLevels[s.difficulty - 1]}{retry && " · Retry " + retry.attempt}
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
        <p>Retry the same challenge without changing your original score or streak.</p>
        <GameRetry game="challenge" day={s.day} attempt={(retry?.attempt ?? 0) + 1} />
        </div>
      ) : s.startedAt ? (
        <BrainPractice
          key={retry?.attempt ?? 0}
          retry={retry?.attempt}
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

function GameGrid({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section className="studio-panel" id={id}>
      <h2>{title}</h2>
      <div className="extra-arcade">{children}</div>
    </section>
  );
}

async function GameHub({
  pro,
  userId,
  launch,
  audioBanner,
  upgrade,
}: {
  upgrade: React.ReactNode;
  userId: string;
  pro: boolean;
  launch?: string;
  audioBanner: React.ReactNode;
}) {
  const today = await brainDay(userId),
    yesterday = offsetDay(today, -1);
  const operationPrefix = "game/" + today + "/";
  const [played, games, sessions, freezes, sub, rewards, purchases, challenge, collection, retries] = await Promise.all([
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
    pro ? prisma.activityCharge.findUnique({where:{userId_operation:{userId, operation:gameBundleOperation}},select:{operation:true}}) : null,
    prisma.brainRetry.findMany({ where: { userId, day: today, finishedAt: null }, select: { game: true } }),
  ]);
  const replaying = new Set(retries.map(row => row.game));
  const days = new Set([...played, ...sessions, ...freezes].map((x) => x.day)),
    done = new Set(games.filter(g => pro || !inGameBundle(g.game)).map(g => g.game)),
    free = Math.max(0, 2 - freezes.filter((f) => !f.cost).length);
  const wallet = balance(sub);
  const credits = wallet.monthly + wallet.extra + rewards.available;
  const unlocked = new Set(purchases.map(p => p.operation.slice(operationPrefix.length)));
  const challengeState = replaying.has("challenge") ? "started" : challenge?.finishedAt ? "finished" : challenge?.startedAt ? "started" : "new";
  if (isGame(launch) && !pro && inGameBundle(launch)) redirect("/app/brain#game-collection");
  if (isGame(launch) && (done.has(launch) || unlocked.has(launch))) redirect("/app/brain/games/" + launch);
  if (launch === "challenge" && challengeState !== "new") redirect("/app/brain?view=challenge");

  function gameCard(game: (typeof brainGames)[number]) {
    const state = replaying.has(game.id) ? "started" : done.has(game.id) ? "finished" : unlocked.has(game.id) ? "started" : "new";
    return <ArcadeCard key={game.id} game={game} day={today} member={wallet.current} credits={credits}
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
            {done.size} / {brainGames.filter(g => !inGameBundle(g.id) || (pro && (collection || done.has(g.id) || unlocked.has(g.id)))).length} completed ·{" "}
            {brainStreak(days, today)} day streak
          </strong>
          <p>Finish a game or the daily challenge to keep your streak. </p>
          <Link className="studio-action" href="/app/assessment?dream=general&view=brain">Brain performance check →</Link>
        </section>
        <section className="studio-panel">
          <h2>Your credits</h2>
          <strong>
            {credits} credits
          </strong>{" "}
          <Link className="workspace-cta" href={wallet.current?"/app/subscriptions#top-up":"/app/subscriptions"}>{wallet.current?"Top up credits":"View plans"}</Link>
          <p>
            {free} of 2 free freezes left. Each additional freeze costs 50
            credits and covers one missed day.
          </p>
          {!days.has(yesterday) && days.has(offsetDay(today, -2)) && (
            <FreezeButton day={yesterday} cost={free ? 0 : 50} />
          )}
        </section>
      </div>
      <GameGrid title="More games &amp; reasoning tests">
        {brainGames.slice(6).filter(g => !inGameBundle(g.id)).map(gameCard)}
      </GameGrid>
      <div className="audio-banner-wrap" id="game-collection">
        <section className="audio-pass-banner" aria-label="Brain Studio collection">
          <div className="audio-banner-intro">
            <span className="audio-emblem" aria-hidden="true"><Icon name="layers" size={38} /></span>
            <div><h2>Brain Studio collection</h2>
              <p>20 games for planning, recall and spatial reasoning. Each play or retry costs 1 credit while Pro is active.</p>
            </div>
          </div>
          <div className="audio-banner-art" aria-hidden="true">
            <svg className="collection-controller" viewBox="0 0 200 142" fill="none">
              <defs><linearGradient id="gamepad-shell" x2=".25" y2="1"><stop stopColor="#fff5d7"/><stop offset=".55" stopColor="#ffb980"/><stop offset="1" stopColor="#db6160"/></linearGradient></defs>
              <ellipse cx="102" cy="125" rx="67" ry="7" fill="#420b1d" opacity=".55" />
              <g transform="rotate(-10 100 70)">
                <path d="M66 25 Q36 25 29 60 L19 101 C15 128 42 134 59 111 L78 90 H122 L141 111 C158 134 185 128 181 101 L171 60 Q164 25 134 25Z" fill="url(#gamepad-shell)" stroke="#ffc79c" strokeWidth="2"/>
                <path d="M43 61H73M58 46V76" stroke="#612038" strokeWidth="10" strokeLinecap="round"/>
                <g fill="#892843"><circle cx="141" cy="46" r="6"/><circle cx="127" cy="60" r="6"/><circle cx="155" cy="60" r="6"/><circle cx="141" cy="74" r="6"/></g>
                <rect x="91" y="64" width="18" height="6" rx="3" fill="#862038"/>
              </g>
            </svg>
          </div>
          <div className="audio-banner-offer">
            <strong><Icon name="crown" size={20} />Pro only</strong>
            <p>{collection ? "Collection unlocked" : <><b>{gameBundlePrice}</b> credits once</>}</p>
            {pro ? <a className="audio-cta" href="#collection-games">{collection ? "View games" : "Preview games"} <Icon name="arrow-right" size={16}/></a>
              : upgrade}
          </div>
        </section>
      </div>
      {pro && (
        <GameGrid id="collection-games" title="Pro games">
          {brainGames.filter(g => inGameBundle(g.id)).map(gameCard)}
        </GameGrid>
      )}
      <ArcadeCard state={challengeState} day={today} member={wallet.current} credits={credits} initiallyOpen={launch === "challenge"} />
    </>
  );
}
