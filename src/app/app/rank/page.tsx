import Link from "next/link";
import { rankingPractice } from "@/shared/sunday-exam";
import { pageWindow } from "@/shared/page-window";
import { SundayStart } from "@/components/platform/app/SundayStart";
import { prisma } from "@/server/db";
import { offsetDay } from "@/shared/brain-games";
import { requireStudyUser } from "@/server/platform/study-access";
import { StudioHero, EvaInsight } from "@/components/platform/app/StudioLayout";
import {
  availableWeeklyPaper,
  weeklyBoard,
} from "@/server/platform/weekly-exam";
import { sundayWindow, type MarkedWeeklyQuestion } from "@/shared/sunday-exam";
import { SundayExam } from "@/components/platform/app/SundayExam";
export const metadata = { title: "My Rank" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ sitting?: string; p?: string }>;
}) {
  const user = await requireStudyUser(),
    window = sundayWindow();
  const params = await searchParams;
  const preview = params.sitting === "practice",
    day = preview ? rankingPractice : window.next;
  const boardDay = preview ? day : window.latest;
  const page = Math.min(10000, Math.max(1, parseInt(params.p || "1") || 1));
  const [paper, board] = await Promise.all([
    availableWeeklyPaper(day),
    weeklyBoard(boardDay, user.id, page),
  ]);
  const previous =
    !preview &&
    (await prisma.weeklyRankEntry.findUnique({
      where: {
        day_userId: { day: offsetDay(window.latest, -7), userId: user.id },
      },
      select: { score: true },
    }));
  const previousRank = previous
    ? 1 +
      (await prisma.weeklyRankEntry.count({
        where: {
          day: offsetDay(window.latest, -7),
          score: { gt: previous.score },
        },
      }))
    : null;
  const below =
    board.score !== undefined && board.participants > 1
      ? await prisma.weeklyRankEntry.count({
          where: { day: boardDay, score: { lt: board.score } },
        })
      : null;
  const change = board.rank && previousRank ? previousRank - board.rank : null;
  const unlocked =
    (preview || window.open) &&
    (await prisma.activityCharge.count({
      where: { userId: user.id, operation: "sunday/" + day },
    }));
  const items = (paper?.questions ?? []) as unknown as MarkedWeeklyQuestion[];
  const date = (day: string) =>
    new Date(day + "T12:00:00Z").toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  return (
    <div className="studio-stack">
      <StudioHero
        title="My"
        accent="rank"
        art="trophy"
        description="Your place in TopRank’s weekly platform exam."
      />
      <nav className="rank-switch" aria-label="Ranking competition">
        <Link aria-current={!preview ? "page" : undefined} href="/app/rank">
          Sunday competition
        </Link>
        <Link
          aria-current={preview ? "page" : undefined}
          href="/app/rank?sitting=practice"
        >
          Practice leaderboard
        </Link>
      </nav>
      <div className="rank-summary">
        {[
          ["My rank", board.rank ? "#" + board.rank : "Unranked"],
          ["Participants", board.participants],
          [
            "Scored above",
            below === null
              ? "—"
              : Math.round((100 * below) / (board.participants - 1)) +
                "% of peers",
          ],
          [
            preview ? "Paper length" : "Weekly change",
            preview
              ? items.length + " questions"
              : change === null
                ? "—"
                : change > 0
                  ? "↑ " + change
                  : change < 0
                    ? "↓ " + Math.abs(change)
                    : "No change",
          ],
        ].map(([label, value]) => (
          <div className="studio-panel" key={label}>
            <small>{label}</small>
            <strong className="report-number">{value}</strong>
          </div>
        ))}
      </div>
      <EvaInsight>
        {preview
          ? "This general practice sitting is open now and has its own leaderboard."
          : "Every Sunday I’ll have one shared general paper ready for everyone."}{" "}
        Each correct answer earns one point. Equal scores share a rank.
      </EvaInsight>
      <section className="studio-panel studio-stack">
        <h2>
          {preview
            ? "General practice exam"
            : "Sunday exam · " + date(window.next)}
        </h2>
        <p>
          {items.length} questions · One submission ·{" "}
          {preview ? "Open now" : "Open Sunday, midnight to midnight IST"}
        </p>
        {!items.length ? (
          <p>
            The next reviewed paper is being prepared. Check back before the
            Sunday sitting.
          </p>
        ) : preview || window.open ? (
          board.rank ? (
            <strong>
              Submitted · {board.score} / {items.length}
            </strong>
          ) : !unlocked ? (
            <SundayStart day={day} />
          ) : (
            <SundayExam
              key={day}
              learnerId={user.id}
              day={day}
              questions={items.map(({ id, text, choices }) => ({
                id,
                text,
                choices,
              }))}
            />
          )
        ) : (
          <p>
            Your next paper opens on {date(window.next)}.{" "}
            <Link className="tp-text-link" href="/app/rank?sitting=practice">
              Try the 50-question practice exam now →
            </Link>
          </p>
        )}
      </section>
      <section className="studio-panel rank-ladder">
        <header>
          <div>
            <small>{preview ? "General practice" : date(boardDay)}</small>
            <h2>Leaderboard</h2>
          </div>
          <span>
            {board.participants}{" "}
            {board.participants === 1 ? "learner" : "learners"}
          </span>
        </header>
        {board.rank && (
          <p className="rank-personal">
            <span>
              Your position <strong>#{board.rank}</strong>
            </span>
            <span>{board.score} points</span>
          </p>
        )}
        <table>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Learner</th>
              <th scope="col">Points</th>
            </tr>
          </thead>
          <tbody>
            {board.rows.map((row) => (
              <tr key={row.id} data-you={row.id === user.id || undefined}>
                <td>
                  <span
                    className="rank-place"
                    data-medal={row.rank <= 3 ? row.rank : undefined}
                  >
                    #{row.rank}
                  </span>
                </td>
                <th scope="row">
                  {row.id === user.id ? "You" : row.name.split(/\s+/)[0]}
                </th>
                <td>{row.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!board.rows.length && (
          <p>
            {board.participants
              ? "No entries on this page."
              : "The first learner to finish will take the lead."}
          </p>
        )}
        {board.participants > 100 && (
          <nav className="rank-switch" aria-label="Leaderboard pages">
            {pageWindow(page, Math.ceil(board.participants / 100)).map(
              (n, i) =>
                n === "gap" ? (
                  <span key={"gap" + i}>…</span>
                ) : (
                  <Link
                    key={n}
                    href={
                      "/app/rank?sitting=" +
                      (preview ? "practice" : "weekly") +
                      "&p=" +
                      n
                    }
                    aria-current={n === page ? "page" : undefined}
                  >
                    {n}
                  </Link>
                ),
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
