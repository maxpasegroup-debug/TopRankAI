import Link from "next/link";
import { StudioHero } from "@/components/platform/app/StudioLayout";
import { requireStudyUser } from "@/server/platform/study-access";
import { dailyChallenge, challengeItems } from "@/server/platform/studio-brain";
import { BrainPractice } from "@/components/platform/app/BrainPractice";
import { prisma } from "@/server/db";
import {
  AudioLibrary,
  AudioLibraryHeader,
} from "@/components/platform/app/AudioLibrary";
import { DailyGame, FreezeButton } from "@/components/platform/app/DailyGame";
import {
  brainGames,
  brainStreak,
  isGame,
  offsetDay,
} from "@/shared/brain-games";
import { dailyGame } from "@/server/platform/daily-games";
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
      <nav className="studio-tabs" aria-label="Brain Studio views">
        <Link aria-current={!audio ? "page" : undefined} href="/app/brain">
          Daily Challenge
        </Link>
        <Link aria-current={audio ? "page" : undefined} href="?view=audio">
          Audio Library
        </Link>
      </nav>
      {audio ? (
        <AudioLibrary tracks={recordings} />
      ) : (
        <GameHub userId={user.id} selected={params.game} />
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
  selected,
}: {
  userId: string;
  selected?: string;
}) {
  const today = await brainDay(userId),
    yesterday = offsetDay(today, -1);
  const [played, games, sessions, freezes] = await Promise.all([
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
  ]);
  const days = new Set([...played, ...sessions, ...freezes].map((x) => x.day)),
    done = new Set(games.map((g) => g.game)),
    free = Math.max(0, 2 - freezes.filter((f) => !f.cost).length);
  const chosen = isGame(selected)
    ? brainGames.find((g) => g.id === selected)
    : undefined;
  return (
    <>
      <section className="brain-tiles" aria-label="Daily games">
        {brainGames.map((g) => (
          <Link
            key={g.id}
            className="studio-panel brain-tile"
            aria-current={chosen?.id === g.id ? "page" : undefined}
            href={"?game=" + g.id + "#daily-board"}
          >
            <Icon name={g.icon as IconName} size={26} />
            <small>{g.category}</small>
            <strong>{g.title}</strong>
            <p>{g.detail}</p>
            <b>{done.has(g.id) ? "Completed ✓" : "Play →"}</b>
          </Link>
        ))}
      </section>
      {chosen && (
        <section className="studio-panel studio-stack" id="daily-board">
          <small>{today} · Daily puzzle</small>
          <h2>{chosen.title}</h2>
          {done.has(chosen.id) ? (
            <p>You solved today’s board. A new puzzle opens tomorrow.</p>
          ) : (
            <DailyGame
              key={today + chosen.id}
              day={today}
              game={chosen.id}
              puzzle={dailyGame(today, chosen.id).puzzle}
            />
          )}
        </section>
      )}
      <Link className="studio-audio-cover" href="?view=audio">
        <div>
          <h2>Brain audio library</h2>
          <p>Browse guided recordings for recall and exam focus →</p>
        </div>
      </Link>
      <div className="studio-columns">
        <section className="studio-panel">
          <h2>{brainStreak(days, today)} day streak</h2>
          <p>
            Finish a game or the daily challenge to keep your streak.{" "}
            {done.size} of 6 games solved today.
          </p>
        </section>
        <section className="studio-panel">
          <h2>Streak protection</h2>
          <p>
            {free} of 2 free freezes left. Each additional freeze costs 50
            credits and covers one missed day.
          </p>
          {!days.has(yesterday) && days.has(offsetDay(today, -2)) && (
            <FreezeButton day={yesterday} cost={free ? 0 : 50} />
          )}
        </section>
      </div>
      <Challenge userId={userId} />
    </>
  );
}
