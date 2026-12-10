import { sundayWindow } from "@/shared/sunday-exam";
import Link from "next/link";
import { IntroTraining } from "@/components/platform/app/IntroTraining";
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
  if (!subscription)
    return (
      <div className="studio-stack">
        <StudioHero
          title="Training"
          accent="arena"
          art="training-view"
          description="Your introductory sitting and its result."
        />
        <IntroTraining book={book} userId={user.id} />
        <section className="studio-panel arena-main">
          <h2>Follow-up training</h2>
          <p>Standard and Pro include both sessions for your selected exam.</p>
          <div className="world-session-line">
            <b>Weakness Training</b>
            <span>Retry only the questions you answered incorrectly</span>
          </div>
          <div className="world-session-line">
            <b>Revision Exam</b>
            <span>Repeat the full paper in a new question order</span>
          </div>
          <Link className="studio-action" href="/app/subscriptions">
            Explore plans →
          </Link>
        </section>
      </div>
    );
  const history = view === "history",
    target = book.active?.target;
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
        <Link aria-current={!history ? "page" : undefined} href="/app/training">
          Today
        </Link>
        <Link aria-current={history ? "page" : undefined} href="?view=history">
          History
        </Link>
      </nav>
      {!history && sundayWindow().open && <section className="studio-panel"><h2>EVA’s Sunday exam</h2><p>Take today’s shared paper to earn your platform rank. Entries close at midnight IST.</p><Link href="/app/rank" className="studio-action">Open Sunday exam →</Link></section>}
      {history ? (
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
        <StudioMission userId={user.id} book={book} sourceId={source} />
      )}
    </div>
  );
}
