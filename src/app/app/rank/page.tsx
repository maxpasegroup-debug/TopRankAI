import { lockedFeature } from "@/components/platform/app/SubscriptionPanel";
import { QuestionNoteActions } from "@/components/platform/app/QuestionNoteActions";
import Link from "next/link";
import { redirect } from "next/navigation";
import { pageWindow } from "@/shared/page-window";
import { SundayStart } from "@/components/platform/app/SundayStart";
import { prisma } from "@/server/db";
import { offsetDay } from "@/shared/brain-games";
import { requireStudyUser } from "@/server/platform/study-access";
import { StudioHero } from "@/components/platform/app/StudioLayout";
import {
  availableWeeklyPaper,
  rankingAdmission,
  rankingStartTime,
  personalWeeklyRank,
  weeklyBoard,
} from "@/server/platform/weekly-exam";
import { SubmissionCelebration } from "@/components/platform/app/TimerNotice";
import { ScheduleRefresh } from "@/components/platform/app/ScheduleRefresh";
import { RANKING_SIZE, rankingStart, rankTime, sundayWindow, type MarkedWeeklyQuestion } from "@/shared/sunday-exam";
import { SundayExam } from "@/components/platform/app/SundayExam";
export const metadata = { title: "My Rank" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; sitting?: string; p?: string }>;
}) {
  const locked = await lockedFeature("My Rank");
  if (locked) return locked;
  const user = await requireStudyUser(),
    window = sundayWindow();
  const params = await searchParams;
  if (params.sitting) redirect("/app/rank");
  const day = window.latest;
  const page = Math.min(10000, Math.max(1, parseInt(params.p || "1") || 1));
  const [paper, board] = await Promise.all([
    availableWeeklyPaper(day),
    weeklyBoard(day, user.id, page),
  ]);
  const previousRank = (await personalWeeklyRank(offsetDay(window.latest, -7), user.id))?.rank;
  const below =
    board.score !== undefined && board.participants > 1
      ? await prisma.weeklyRankEntry.count({
          where: { day: day, score: { lt: board.score } },
        })
      : null;
  const change = board.rank && previousRank ? previousRank - board.rank : null;
  const admission = await prisma.activityCharge.findFirst({ where: rankingAdmission(user.id, day), orderBy: { operation: "asc" }, select: { createdAt: true, operation: true, rankingStartedAt: true } });
  const started = rankingStartTime(admission, day);
  const items = (paper?.questions ?? []) as unknown as MarkedWeeklyQuestion[];
  const rankNotes = board.rank ? await prisma.learnerExamNote.findMany({
    where: { userId: user.id, rankingDay: day }, select: { id: true, version: true, questionId: true },
  }) : [];
  const noteByQuestion = new Map(rankNotes.map(n => [n.questionId, n]));
  const date = (day: string) =>
    new Date(day + "T12:00:00Z").toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    });
  if (params.view === "test") {
    if (board.rank) redirect("/app/rank#leaderboard");
    if (!started || !items.length) redirect("/app/rank#ranking-test");
    return <section id="ranking-test" className="studio-panel ranking-player">
      <header><Link className="game-back" href="/app/rank">Back to My Rank</Link><h1>Ranking Test</h1></header>
      <SundayExam key={day} learnerId={user.id} day={day} legacyDraft={!admission?.rankingStartedAt} started={+started} serverNow={Date.now()} questions={items.map(({ id, text, choices }) => ({ id, text, choices }))} />
    </section>;
  }
  const results = (
    <div className="studio-stack">
      <StudioHero
        title="My"
        accent="rank"
        art="trophy"
        description="Your place in TopRank’s weekly platform exam."
      />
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
            "Weekly change",
            change === null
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
      <section id="ranking-test" className="studio-panel ranking-ticket">
        <h2>Ranking Test</h2>
        <p>{RANKING_SIZE} general questions · One submission per week</p>
        <p>New questions every Sunday. Generation starts at 10 AM IST and the test opens after review.</p>
        {window.open && !items.length && <ScheduleRefresh watch opensAt={+rankingStart(day)} />}
        <ul>
          <li>Each correct answer earns 1 point. A wrong answer earns 0.</li>
          <li>Answer all questions. You can go back and change a selection before submitting.</li>
          <li>Higher scores rank first. For equal scores, the faster finish ranks higher. The timer runs from start to submission, including time away.</li>
        </ul>
        {board.rank ? <p><strong>Submitted · {board.score} / {items.length}</strong></p>
          : !items.length ? <p>{window.open ? "EVA is preparing and checking this week’s questions." : "Next generation · " + date(window.next) + " at 10 AM IST"}</p>
          : started ? <Link className="tp-btn" href="/app/rank?view=test">Resume Ranking Test</Link>
          : <SundayStart day={day} paid={Boolean(admission)} />}
      </section>
      {board.rank && <details className="studio-panel"><summary>Generate notes from your Ranking Test</summary>
        <div className="studio-stack">{items.map((q,i) => <div className="tp-note" key={q.id}>
          <p><strong>{i + 1}.</strong> {q.text}</p>
          <QuestionNoteActions source={"ranking/" + day} questionId={q.id} note={noteByQuestion.get(q.id)} />
        </div>)}</div></details>}
      <section id="leaderboard" className="studio-panel rank-ladder">
        <header>
          <div>
            <small>{"Week of " + date(day)}</small>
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
            <span>{board.score} points · {rankTime(board.elapsedSeconds)}</span>
          </p>
        )}
        <table>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Learner</th>
              <th scope="col">Points</th>
              <th scope="col">Time</th>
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
                <td>{rankTime(row.elapsedSeconds)}</td>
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
                    href={"/app/rank?p=" + n + "#leaderboard"}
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
  return board.submittedAt && Date.now() - board.submittedAt.getTime() < 60_000
    ? <SubmissionCelebration attemptId={"ranking/" + day + "/" + user.id}>{results}</SubmissionCelebration>
    : results;
}
