import Link from "next/link";
import { redirect } from "next/navigation";
import { balance } from "@/server/platform/training-wallet";
import { getSubscription } from "@/server/platform/subscriptions";
import { rewardsWallet } from "@/server/platform/studio-rewards";
import { StudioHero } from "@/components/platform/app/StudioLayout";
import { requireStudyUser } from "@/server/platform/study-access";
import { dailyChallenge, challengeItems } from "@/server/platform/studio-brain";
import { BrainPractice } from "@/components/platform/app/BrainPractice";
import { prisma } from "@/server/db";
import {
  AudioLibrary,
  AudioLibraryHeader,
} from "@/components/platform/app/AudioLibrary";
import { FreezeButton } from "@/components/platform/app/DailyGame";
import {
  brainGames,
  brainStreak,
  isGame,
  offsetDay,
} from "@/shared/brain-games";

import { brainDay } from "@/server/platform/studio-brain";
import { Icon, type IconName } from "@/components/platform/Icon";
export const metadata = { title: "Brain Studio" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; game?: string }>;
}) {
  const user = await requireStudyUser(),
    params = await searchParams,
    audio = params.view === "audio";
  if (isGame(params.game)) redirect("/app/brain/games/" + params.game);
  const recordings = audio
    ? await prisma.studioRecording.findMany({
        where: { published: true },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          title: true,
          language: true,
          topic: true,
          url: true,
          thumbnailUrl: true,
        },
      })
    : [];
  return (
    <div className="studio-stack">
      {audio ? (
        <AudioLibraryHeader />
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
        <AudioLibrary tracks={recordings} />
      ) : (
        <GameHub userId={user.id} showChallenge={params.view === "challenge"} />
      )}
    </div>
  );
}
async function Challenge({ userId }: { userId: string }) {
  const s = await dailyChallenge(userId),
    items = challengeItems(s),
    previous = await prisma.brainSession.findMany({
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
        {s.day} · Level {s.difficulty}
      </span>
      <h2>{s.kind} challenge</h2>
      <p>
        Three prompts ·{" "}
        {s.kind === "Memory"
          ? "Read the word sequence for eight seconds and recall the positions."
          : "Work at your own pace."}
      </p>
      {s.finishedAt ? (
        <p>
          <strong>{s.correct}/3 correct</strong> ·{" "}
          {Math.round((+s.finishedAt - Number(s.startedAt)) / 1000)} seconds. A
          fresh activity opens on your next study day.
        </p>
      ) : (
        <BrainPractice
          day={s.day}
          started={s.startedAt?.getTime() ?? null}
          items={s.startedAt ? items.map((i) => i.prompt) : []}
          study={
            s.startedAt && Date.now() < +s.startedAt + 8000
              ? items[0].study
              : undefined
          }
        />
      )}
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
  showChallenge,
}: {
  userId: string;
  showChallenge: boolean;
}) {
  const today = await brainDay(userId),
    yesterday = offsetDay(today, -1);
  const [played, games, sessions, freezes, sub, rewards] = await Promise.all([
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
  ]);
  const days = new Set([...played, ...sessions, ...freezes].map((x) => x.day)),
    done = new Set(games.map((g) => g.game)),
    free = Math.max(0, 2 - freezes.filter((f) => !f.cost).length);
  const wallet = balance(sub);
  return (
    <>
      <section
        className="brain-tiles brain-arcade-menu"
        aria-label="Daily games"
      >
        {brainGames.slice(0, 6).map((g) => (
          <Link
            key={g.id}
            className="studio-panel brain-tile"
            href={"/app/brain/games/" + g.id}
          >
            <Icon name={g.icon as IconName} size={26} />
            <strong>{g.category}</strong>
            <small>{g.title}</small>
            <p>{g.detail}</p>
            <b>{done.has(g.id) ? "Completed ✓" : "Open →"}</b>
          </Link>
        ))}
      </section>
      <Link className="studio-audio-cover arcade-audio" href="?view=audio">
        <div>
          <h2>Brain audio library</h2>
          <p>Guided recordings for recall, focus and exam preparation.</p>
          <strong>Open audio library →</strong>
        </div>
      </Link>
      <div className="studio-columns">
        <section className="studio-panel">
          <h2>Today’s games</h2>
          <strong>
            {done.size} / {brainGames.length} completed ·{" "}
            {brainStreak(days, today)} day streak
          </strong>
          <p>Finish a game or the daily challenge to keep your streak. </p>
        </section>
        <section className="studio-panel">
          <h2>Your credits</h2>
          <strong>
            {wallet.monthly + wallet.extra + rewards.available} credits
          </strong>{" "}
          · <Link href="/app/subscriptions#top-up">Top up →</Link>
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
        <div className="extra-games">
          {brainGames.slice(6).map((g) => (
            <Link key={g.id} href={"/app/brain/games/" + g.id}>
              <Icon name={g.icon as IconName} />
              <strong>{g.title}</strong>
              <small>{g.detail}</small>
              <b>{done.has(g.id) ? "Completed ✓" : "Open →"}</b>
            </Link>
          ))}
        </div>
      </section>
      {showChallenge ? (
        <Challenge userId={userId} />
      ) : (
        <Link className="studio-action" href="?view=challenge">
          Open today’s extra challenge →
        </Link>
      )}
    </>
  );
}
