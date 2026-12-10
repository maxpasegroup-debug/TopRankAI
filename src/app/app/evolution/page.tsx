import Link from "next/link";
import { requireStudyUser } from "@/server/platform/study-access";
import { getDreamBook } from "@/server/platform/studio-dreams";
import {
  GoalPicker,
  StudioHero,
  EvaInsight,
} from "@/components/platform/app/StudioLayout";
import { prisma } from "@/server/db";
export const metadata = { title: "My Evolution" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const user = await requireStudyUser(),
    book = await getDreamBook(user.id),
    days = Number((await searchParams).period) === 90 ? 90 : 30;
  const target = book.active?.target;
  const rows = target
    ? await prisma.examAttempt.findMany({
        where: {
          userId: user.id,
          examId: target.examId,
          status: "SUBMITTED",
          submittedAt: { gte: new Date(Date.now() - days * 86400000) },
        },
        orderBy: { submittedAt: "asc" },
        select: {
          dailyExamId: true,
          submittedAt: true,
          correctCount: true,
          incorrectCount: true,
          unansweredCount: true,
          subjectBreakdown: true,
          dailyExam: { select: { title: true, configSnapshot: true } },
        },
      })
    : [];
  const latest = rows.at(-1);
  function format(d: Date | null) {
    return d?.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: book.timezone,
    });
  }
  function cohort(row: (typeof rows)[number]) {
    const data = row.dailyExam.configSnapshot as {
      paperType?: string;
      partCode?: string;
      mode?: string;
    };
    return [
      data?.mode,
      data?.paperType,
      data?.partCode,
      row.correctCount + row.incorrectCount + row.unansweredCount,
    ].join("|");
  }
  const trend = rows
    .filter(
      (r) =>
        latest &&
        cohort(r) === cohort(latest) &&
        r.correctCount + r.incorrectCount > 0,
    )
    .slice(-10);
  const subjects = new Map<string, { right: number; total: number }>();
  for (const row of rows)
    for (const [name, s] of Object.entries(
      (row.subjectBreakdown ?? {}) as Record<
        string,
        { correct: number; incorrect: number }
      >,
    )) {
      const attempted = s.correct + s.incorrect;
      if (!attempted) continue;
      const sum = subjects.get(name) ?? { right: 0, total: 0 };
      subjects.set(name, {
        right: sum.right + s.correct,
        total: sum.total + attempted,
      });
    }
  const ordered = [...subjects.entries()].sort(
    ([, a], [, b]) => b.right / b.total - a.right / a.total,
  );
  return (
    <div className="studio-stack">
      <StudioHero
        title="My training"
        accent="profile"
        description={
          book.active?.title ?? "Your practice history and progress."
        }
        art="evolution"
      >
        <GoalPicker book={book} to="/app/evolution" />
      </StudioHero>
      <nav className="studio-tabs" aria-label="Time period">
        {[30, 90].map((n) => (
          <Link
            key={n}
            href={"?period=" + n}
            aria-current={days === n ? "page" : undefined}
          >
            Last {n} days
          </Link>
        ))}
      </nav>
      <section className="studio-panel">
        <h2>Practice accuracy</h2>
        <p>
          Correct answers as a share of questions attempted in comparable
          papers.
        </p>
        {trend.length >= 2 ? (
          <div className="studio-graph" aria-label="Accuracy by paper">
            {trend.map((r) => {
              const n = r.correctCount + r.incorrectCount,
                p = Math.round((100 * r.correctCount) / n);
              return (
                <Link
                  key={r.dailyExamId}
                  href={"/app/daily/" + r.dailyExamId + "/result"}
                >
                  <b>{p}%</b>
                  <i style={{ height: Math.max(3, p) + "px" }} />
                  <small>{format(r.submittedAt)}</small>
                  <small>
                    {r.correctCount}/{n}
                  </small>
                </Link>
              );
            })}
          </div>
        ) : (
          <p>
            {latest
              ? "Your first result is recorded. Submit another paper of the same format and length to see a trend."
              : "Submit a paper in this dream to start your private progress record."}
          </p>
        )}
      </section>
      <div className="studio-columns">
        <section className="studio-panel">
          <h2>Subject mastery</h2>
          {ordered.length ? (
            ordered.map(([name, s]) => (
              <div className="studio-row" key={name}>
                <b>{name}</b>
                <span>
                  {s.right}/{s.total} correct
                </span>
              </div>
            ))
          ) : (
            <p>Subject evidence appears with scored answers.</p>
          )}
        </section>
        <EvaInsight>
          {ordered.length
            ? `For this period, ${ordered[0][0]} is your strongest observed subject. ${ordered.at(-1)![1].right < ordered.at(-1)![1].total ? "Revisit the answers you missed in " + ordered.at(-1)![0] + "." : "Continue practising to build more evidence."}`
            : "A first result will help me suggest what to practise next."}
        </EvaInsight>
      </div>
      <section className="studio-panel">
        <h2>Training milestones</h2>
        {rows.length ? (
          <>
            <p>{rows.length} papers submitted during this period.</p>
            <Link href={"/app/daily/" + latest!.dailyExamId + "/result"}>
              Latest result · {format(latest!.submittedAt)} →
            </Link>
          </>
        ) : (
          <Link href="/app/training">Open Training Arena →</Link>
        )}
      </section>
    </div>
  );
}
