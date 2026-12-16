import { LearningProfile } from "@/components/platform/app/LearningProfile";
import { lockedFeature } from "@/components/platform/app/SubscriptionPanel";
import { studyPrescription, paperStanding } from "@/shared/exam-standing";
import "./report.css";
import Link from "next/link";
import { Icon } from "@/components/platform/Icon";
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
            obtainedMarks: true,
            totalMarks: true,
            negativeMarks: true,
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
  for (const row of summary.selected) {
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
      done: !!readiness?.sampledPapers,
    },
    { name: "Answer 100 questions", done: (readiness?.answered ?? 0) >= 100 },
    {
      name: "Reach 70% practice accuracy",
      done: (readiness?.accuracy ?? 0) >= 70,
    },
    { name: "Build a seven-day streak", done: (readiness?.streak ?? 0) >= 7 },
  ];
  const latest = summary.selected.at(-1);
  const marksFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
  const latestSubjects = Object.entries(latest?.subjectBreakdown ?? {}).flatMap(([subject, detail]) =>
    detail && typeof detail === "object" && "marks" in detail && typeof detail.marks === "number"
      ? [{ subject, marks: detail.marks }] : []
  ).sort((a, b) => b.marks - a.marks);
  const extent = Math.max(1, ...latestSubjects.map(row => Math.abs(row.marks)));
  const focus = [...subjects].filter(([, s]) => s.right < s.total)
    .sort(([, a], [, b]) => a.right / a.total - b.right / b.total)[0];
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
            <small>Practice activity score</small>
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
      <div className="evolution-actions">
        <EvolutionPeriod days={days} />
        <Link href="/app/reports/weekly" className="tp-btn tp-btn-ghost">
          <Icon name="chart" size={17} /> Weekly report card
        </Link>
      </div>
      <div className="evo-grid" data-empty={!total}>
        <div className="evo-column evo-left">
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
          {total > 0 && <section className="studio-panel evo-subjects">
            <h2>Subject accuracy</h2>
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
          </section>}
          {total > 0 && dream && <div className="evo-assessment-progress"><LearningProfile userId={user.id} scope={dream.code}/></div>}
        </div>
        <div className="evo-column evo-center">
          {!total ? <section className="studio-panel evo-start">
            <h2>No scored papers in this period</h2>
            <p>Submit a timed paper to see your accuracy, pace and subject results here.</p>
            <Link className="studio-action" href="/app/training">Open Training Arena</Link>
          </section> : <><section className="studio-panel evo-trend">
            <h2>Performance evolution</h2>
            <p>
              {days === 1
                ? "Running totals after each exam today. Accuracy is the share of attempted questions you got right."
                : "Each day combines all papers submitted that day. Accuracy excludes skipped questions."}
            </p>
            <div className="evo-legend">
              <span>Accuracy (%)</span>
              <span>Questions answered</span>
            </div>
            <PerformanceChart key={dream?.code + "-" + days} points={summary.points} daily={days === 1} />
          </section>
          <section className="evo-kpis" aria-label="Training measures">
            {[
              ["Accuracy", accuracy === null ? "—" : accuracy + "%"],
              ["Answered", summary.answered],
              [
                "Pace / answer",
                summary.answered
                  ? Math.round(summary.seconds / summary.answered) + " s"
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
          <section className="studio-panel evo-journey">
            <h2>Answer breakdown</h2>
            <p>{total === 1 ? "Questions on your paper" : "Questions across your " + total + " papers"} this period.</p>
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
          {latest && <section className="studio-panel evo-paper-marks">
            <h2>Latest paper marks</h2>
            <strong className="evo-net-marks">{latest.obtainedMarks.toString()} / {latest.totalMarks.toString()} marks</strong>
            <p>{marksFormat.format(Number(latest.obtainedMarks) + Number(latest.negativeMarks))} earned from correct answers · {latest.negativeMarks.toString()} deducted.</p>
            {latestSubjects.length > 0 && <>
              <h3>Marks by subject</h3>
              <p>Bars start at zero. Marks gained extend right and marks lost extend left.</p>
              <dl>{latestSubjects.map(({ subject, marks }) => <div key={subject}>
                <dt>{subject}</dt><dd>{marksFormat.format(marks)} marks</dd>
                <span className="evo-mark-axis" aria-hidden="true"><i data-negative={marks < 0} style={{ width: (50 * Math.abs(marks) / extent) + "%" }} /></span>
              </div>)}</dl>
            </>}
          </section>}</>}
        </div>
        <div className="evo-column evo-right">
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
      {!total && dream && <LearningProfile userId={user.id} scope={dream.code}/>}
      <section className="studio-panel evo-more" aria-label="Training details">
        {focus && <p><strong>Next focus · {focus[0]}</strong> — {focus[1].right} of {focus[1].total} attempted questions correct this period.</p>}
        {total > 0 && <details>
          <summary>Individual papers this period ({total})</summary>
          <p>These results exclude redos. Pace is the total time spent divided by the number of answers you gave.</p>
          <ul className="evo-paper-list">
            {summary.selected.map((paper, i) => {
              return <li key={paper.dailyExamId}>
                <Link href={"/app/daily/" + paper.dailyExamId + "/result#review"}>
                  Exam {i + 1} · {paper.submittedAt!.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: book.timezone })}
                </Link>
                <span>{paper.obtainedMarks.toString()} / {paper.totalMarks.toString()} marks · {paper.correctCount} correct · {paper.incorrectCount} incorrect · {paper.unansweredCount} skipped</span>
              </li>;
            })}
          </ul>
        </details>}
        <details className="index-method">
          <summary>How is my practice activity score calculated?</summary>
          <p>This tracks practice for this exam across your latest 60 submissions, regardless of the period selected above. It can’t predict a rank or your chance of passing.</p>
          <ul>{readiness?.components.map(c => <li key={c.key}>
            <b>{c.label} · {c.value}/{c.max}</b><span>{c.detail}</span>
          </li>)}</ul>
          <p>Each part is rounded to the nearest point. Full points take 100% accuracy, 10 active days in the last 14, 200 attempted questions and a 14-day streak.</p>
        </details>
      </section>
    </div>
  );
}
