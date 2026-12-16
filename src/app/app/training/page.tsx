import { ReplayList } from "@/components/platform/app/ReplayList";
import { REDO_WINDOW_MS } from "@/server/platform/replay";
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
  const history = view === "history", redo = view === "redo",
    target = book.active?.target;
  // Keep every live sitting reachable, even after a dream switch or midnight.
  const active = !history && !redo ? await prisma.examAttempt.findMany({
    where: { userId: user.id, status: "IN_PROGRESS" },
    orderBy: { deadline: "asc" },
    select: { dailyExamId: true, deadline: true, draftIndex: true, dailyExam: { select: { title: true } } },
  }) : [];
  const replays = !history && target ? await prisma.examAttempt.findMany({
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
        <Link href="/app/practice">Custom tests</Link>
        <Link href="/app/notes">Saved notes</Link>
        <Link aria-current={redo ? "page" : undefined} href="?view=redo" prefetch={false}>Redo papers</Link>
      </nav>
      {active.map(a => <Link className="studio-panel studio-row" key={a.dailyExamId}
        prefetch={false} href={"/app/daily/" + a.dailyExamId}>
        <span><b>{a.dailyExam.title}</b><br />Question {a.draftIndex + 1} · Deadline {a.deadline.toLocaleString("en-IN", {
          timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
        })} IST</span>
        <strong className="studio-action">{a.deadline.getTime() > Date.now() ? "Continue paper" : "View result"}</strong>
      </Link>)}
      {!history && <ReplayList resumableOnly={!redo} papers={replays.map(({ dailyExam: d, submittedAt }) => ({
        id: d.id, title: d.title, count: d.questionIds.length, minutes: d.durationMinutes,
        expiresAt: submittedAt!.getTime() + REDO_WINDOW_MS,
      }))} />}
      {redo ? null : history ? (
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
                {a.status === "SUBMITTED" ? a.obtainedMarks.toString() + " / " + a.totalMarks.toString() + " marks" : a.status.toLowerCase().replace("_", " ")}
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
        <section className="studio-panel"><h2>Ranking Test</h2><p>EVA starts creating 50 new general questions every Sunday at 10 AM IST. The test opens after review.</p><Link href="/app/rank#ranking-test" className="studio-action">Open Ranking Test</Link></section>
        </>
      )}
    </div>
  );
}
