import { lockedFeature } from "@/components/platform/app/SubscriptionPanel";
import { studyPrescription } from "@/shared/exam-standing";
import { paperStanding } from "@/shared/exam-standing";
import Link from "next/link";
import {
  PerformanceChart,
  Distribution,
} from "@/components/platform/ReportCharts";
import { GoalPicker } from "@/components/platform/app/StudioLayout";
import { EVA } from "@/components/eva/eva-companion";
import { requireStudyUser } from "@/server/platform/study-access";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { getReadiness } from "@/server/platform/insights";
import { localDateKey, addDays } from "@/server/platform/utils";
import { EvolutionPeriod } from "@/components/platform/app/EvolutionPeriod";
import { evolutionPeriods, evolutionSeries } from "@/shared/evolution";
import { prisma } from "@/server/db";
export const metadata = { title: "My Evolution" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  const locked = await lockedFeature("My Evolution");
  if (locked) return locked;
  const user = await requireStudyUser(),
    book = await getDreamBook(user.id),
    dream = book.active;
  const period = (await searchParams).period,
    days = Number(evolutionPeriods.find(option => option.value === period)?.value ?? 1);
  const today = localDateKey(new Date(), book.timezone),
    first = addDays(new Date(today + "T00:00Z"), 1 - days)
      .toISOString()
      .slice(0, 10);
  const exam = dream?.target;
  const [rows, readiness] = exam
    ? await Promise.all([
        prisma.examAttempt.findMany({
          where: {
            userId: user.id,
            examId: exam.examId,
            status: "SUBMITTED",
            submittedAt: { gte: addDays(new Date(first + "T00:00Z"), -1) },
          },
          orderBy: [{ submittedAt: "asc" }, { id: "asc" }],
          select: {
            submittedAt: true,
            correctCount: true,
            incorrectCount: true,
            unansweredCount: true,
            timeTakenSeconds: true,
            subjectBreakdown: true,
            dailyExamId: true,
          },
        }),
        getReadiness(user.id, exam),
      ])
    : [[], null];
  const summary = evolutionSeries(
    rows,
    (d) => localDateKey(d, book.timezone),
    first,
    today,
    days === 1,
  );
  const subjects = new Map<string, { right: number; total: number }>();
  for (const row of rows) {
    if (
      !row.submittedAt ||
      localDateKey(row.submittedAt, book.timezone) < first
    )
      continue;
    for (const [name, data] of Object.entries(
      (row.subjectBreakdown ?? {}) as Record<
        string,
        { correct: number; incorrect: number }
      >,
    )) {
      const s = subjects.get(name) ?? { right: 0, total: 0 };
      s.right += data.correct;
      s.total += data.correct + data.incorrect;
      if (s.total) subjects.set(name, s);
    }
  }
  const score = readiness?.latestPaper ? readiness.score : null,
    total = summary.selected.length;
  const accuracy = summary.answered
    ? Math.round((100 * summary.right) / summary.answered)
    : null;
  const milestones = [
    {
      name: "Submit your first paper",
      done: (readiness?.answered ?? 0) > 0 || total > 0,
    },
    { name: "Answer 100 questions", done: (readiness?.answered ?? 0) >= 100 },
    {
      name: "Reach 70% practice accuracy",
      done: (readiness?.accuracy ?? 0) >= 70,
    },
    { name: "Build a seven-day streak", done: (readiness?.streak ?? 0) >= 7 },
    {
      name: "Complete the mapped syllabus",
      done: !!readiness?.syllabus.total && readiness.syllabus.percent === 100,
    },
  ];
  const latest = rows
    .filter(
      (r) =>
        r.submittedAt && localDateKey(r.submittedAt, book.timezone) >= first,
    )
    .at(-1);
  return (
    <div className="studio-stack evolution-page">
      <header className="evo-hero">
        <div>
          <h1>
            My <em>Training Profile</em>
          </h1>
          <p>
            Your progress in{" "}
            {dream?.exam.shortName || dream?.exam.name || "exam preparation"}.
          </p>
          <GoalPicker book={book} />
        </div>
        <img src="/brand/studio-art/evolution.svg" alt="" draggable={false} />
        <div className="evo-index">
          <div>
            <small>Preparation index</small>
            <strong>{score === null ? "—" : score + "/100"}</strong>
          </div>
          <div
            aria-hidden="true"
            className="evo-gauge"
            style={{
              background:
                "conic-gradient(#dc7593 " +
                (score ?? 0) +
                "%, var(--tp-line) 0)",
            }}
          />
        </div>
      </header>
      <EvolutionPeriod days={days} />
      <div className="evo-grid">
        <section className="evo-profile">
          <div className="evo-avatar">
            {user.avatarUrl ? (
              <img src={user.avatarUrl} alt="" />
            ) : (
              user.name?.slice(0, 1)
            )}
          </div>
          <h2>{user.name}</h2>
          <p>{dream?.level.toLowerCase() || "Learner"}</p>
          <dl>
            <dt>Dream</dt>
            <dd>{dream?.title || "Choose a dream"}</dd>
            <dt>Active exams</dt>
            <dd>{book.dreams.length}</dd>
            <dt>Training streak</dt>
            <dd>{readiness?.streak ?? 0} days</dd>
            <dt>Papers this period</dt>
            <dd>{total}</dd>
          </dl>
        </section>
        <section className="studio-panel evo-trend">
          <h2>Performance evolution</h2>
          <p>
            {days === 1
              ? "Combined result after each exam today."
              : "Combined results for each day you took an exam."}
          </p>
          <div className="evo-legend">
            <span>Accuracy</span>
            <span>Questions answered</span>
          </div>
          <PerformanceChart key={dream?.code} points={summary.points} />
        </section>
        <aside className="evo-insight">
          <EVA compact state="encouraging" />
          <h2>EVA Insight</h2>
          <p>
            {readiness?.coachSummary || (readiness?.latestPaper ? paperStanding(readiness.latestPaper, readiness.sampledPapers === 1) : "Take your first exam and I’ll show your starting point here.")}
          </p>
          {readiness?.latestPaper && <div className="evolution-standing">
            <strong>Your exam standing</strong>
            <p>{readiness.latestPaper.fullMock ? "On the full mock" : "On this practice set"}, you earned {readiness.latestPaper.marks} of {readiness.latestPaper.maxMarks} marks. {readiness.latestPaper.fullMock ? "This measures your performance under the paper’s scoring rules." : readiness.latestPaper.officialMarks && readiness.latestPaper.maxMarks > 0 ? `At the same scoring rate across the full paper, that would be about ${Math.round(readiness.latestPaper.marks * readiness.latestPaper.officialMarks / readiness.latestPaper.maxMarks)} out of ${readiness.latestPaper.officialMarks}. A full timed mock will give you a better measure.` : "A full timed mock will give you a closer comparison with the real exam."}</p>
            <p>{studyPrescription(readiness.latestPaper, exam?.dailyMinutes ?? 30, dream?.date, today)}</p>
          </div>}
        </aside>
        <section className="evo-kpis" aria-label="Training measures">
          {[
            ["Accuracy", accuracy === null ? "—" : accuracy + "%"],
            [
              "Syllabus covered",
              readiness?.syllabus.total
                ? readiness.syllabus.percent + "%"
                : "—",
            ],
            [
              "Pace",
              summary.answered
                ? Math.round(summary.seconds / summary.answered) + " s/answer"
                : "—",
            ],
            ["Active days", summary.activeDays + " / " + days],
          ].map(([label, val]) => (
            <div className="studio-panel" key={label}>
              <small>{label}</small>
              <strong>{val}</strong>
            </div>
          ))}
        </section>
        <section className="studio-panel evo-subjects">
          <h2>Subject mastery</h2>
          {subjects.size ? (
            [...subjects]
              .sort(([, a], [, b]) => b.right / b.total - a.right / a.total)
              .map(([name, s], i) => (
                <div className="evo-subject" key={name}>
                  <span>{name}</span>
                  <b>{Math.round((100 * s.right) / s.total)}%</b>
                  <meter
                    min={0}
                    max={s.total}
                    value={s.right}
                    aria-label={name}
                    style={
                      {
                        "--bar": ["#258582", "#cd7854", "#8b68be", "#4894c6"][
                          i % 4
                        ],
                      } as React.CSSProperties
                    }
                  />
                </div>
              ))
          ) : (
            <p>Your first scored answers will appear here.</p>
          )}
        </section>
        <section className="studio-panel evo-journey">
          <h2>Progress journey</h2>
          <Distribution
            items={[
              { label: "Correct", value: summary.right },
              { label: "Incorrect", value: summary.answered - summary.right },
              { label: "Unanswered", value: summary.skipped },
            ]}
          />
          {latest && (
            <Link className="workspace-cta" href={"/app/daily/" + latest.dailyExamId + "/result"}>
              Review latest exam
            </Link>
          )}
        </section>
        <section className="studio-panel evo-milestones">
          <h2>Milestones</h2>
          <p>
            {milestones.filter((m) => m.done).length} of {milestones.length}{" "}
            reached
          </p>
          <ul>
            {milestones.map((m) => (
              <li key={m.name}>
                <b aria-label={m.done ? "Reached" : "Upcoming"}>
                  {m.done ? "✓" : "○"}
                </b>{" "}
                {m.name}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
