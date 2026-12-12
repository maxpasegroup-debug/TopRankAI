import { ReplayList } from "@/components/platform/app/ReplayList";
import { hasTimerPractice, REDO_WINDOW_MS } from "@/server/platform/replay";
import Link from "next/link";
import { SubscriptionPanel } from "@/components/platform/app/SubscriptionPanel";
import { requireAuth } from "@/server/auth/session";
import { getProSubscription } from "@/server/platform/pro";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { GoalPicker, StudioHero } from "@/components/platform/app/StudioLayout";
import { StudioMission } from "@/components/platform/app/StudioMission";
import { prisma } from "@/server/db";
export const metadata = { title: "Training Arena" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; source?: string }>;
}) {
  const user = await requireAuth();
  const [book, subscription, {view, source}] = await Promise.all([getDreamBook(user.id), getProSubscription(user.id), searchParams]);
  if (!subscription) return <SubscriptionPanel name="Training Arena" />;
  const timer = await hasTimerPractice(user.id);
  const history = view === "history", redo = view === "redo",
    target = book.active?.target;
  const replays = redo && target ? await prisma.examAttempt.findMany({
    where: { userId: user.id, examId: target.examId, status: "SUBMITTED", submittedAt: { gt: new Date(Date.now() - REDO_WINDOW_MS) } },
    select: { submittedAt: true, dailyExam: { select: { id: true, title: true, durationMinutes: true, questionIds: true } } },
    orderBy: { submittedAt: "desc" },
  }) : [];
  const attempts =
    history && target
      ? await prisma.examAttempt.findMany({
          where: { userId: user.id, examId: target.examId },
          include: { dailyExam: { select: { title: true } } },
          orderBy: { startedAt: "desc" },
          take: 100,
        })
      : [];
  return (
    <div className="studio-stack">
      <StudioHero
        title="Today’s"
        accent="training"
        art="training-view"
        description="Your practice, revision and next sitting in one place."
      >
        <GoalPicker book={book} to="/app/training" />
      </StudioHero>
      <nav className="studio-tabs" aria-label="Training views">
        <Link aria-current={!history && !redo ? "page" : undefined} href="/app/training">
          Today
        </Link>
        <Link aria-current={history ? "page" : undefined} href="?view=history">
          History
        </Link>
        <Link aria-current={redo ? "page" : undefined} href="?view=redo" prefetch={false}>Redo papers</Link>
      </nav>
      {timer && !history && <section className="studio-panel">
        <h2>Private timer test</h2>
        <p>10 questions · 12 minutes · 0 credits. Leave the timer running to see EVA at 10 min, 5 min, 1 min, 30 sec and 5 sec. This won’t affect My Evolution.</p>
        <Link className="studio-action" href="/app/training/redo/timer" prefetch={false}>Start timer test</Link>
      </section>}
      {redo ? <ReplayList papers={replays.map(({ dailyExam: d, submittedAt }) => ({
        id: d.id, title: d.title, count: d.questionIds.length, minutes: d.durationMinutes,
        expiresAt: submittedAt!.getTime() + REDO_WINDOW_MS,
      }))} /> : history ? (
        <section className="studio-panel">
          <h2>Training history</h2>
          {attempts.map((a) => (
            <Link
              key={a.id}
              className="studio-row"
              href={
                "/app/daily/" +
                a.dailyExamId +
                (a.status === "SUBMITTED" ? "/result" : "")
              }
            >
              <b>{a.dailyExam.title}</b>
              <span>
                {a.startedAt.toLocaleDateString("en-IN")} ·{" "}
                {a.status.toLowerCase().replace("_", " ")}
              </span>
            </Link>
          ))}
          {!attempts.length && (
            <p>
              Your attempts for this dream appear here after you start a paper.
            </p>
          )}
        </section>
      ) : (
        <><StudioMission userId={user.id} book={book} sourceId={source} />
        <section className="studio-panel"><h2>Ranking Test</h2><p>Take this week’s general questions to earn your place on the leaderboard.</p><Link href="/app/rank#ranking-test" className="studio-action">Open Ranking Test</Link></section>
        </>
      )}
    </div>
  );
}
