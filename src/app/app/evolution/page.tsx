import { lockedFeature } from "@/components/platform/app/SubscriptionPanel";
import { studyPrescription } from "@/shared/exam-standing";
import "./report.css";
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
      subjects.set(name, s);
    }
  }
  const score = readiness?.latestPaper ? readiness.score : null,
    total = summary.selected.length;
  const accuracy = summary.answered
    ? Math.round((100 * summary.right) / summary.answered)
    : null;
  const latest = readiness?.latestPaper;
  const trend = days === 1 ? summary.selected.map((r, i) => ({
    label: "Paper " + (i + 1) + " · " + r.submittedAt!.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: book.timezone }),
    correct: r.correctCount, attempted: r.correctCount + r.incorrectCount,
    href: "/app/daily/" + r.dailyExamId + "/result#review",
  })) : summary.points.map(p => ({
    label: new Date(p.label + "T00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: days > 180 ? "numeric" : undefined, timeZone: "UTC" }),
    correct: p.correct, attempted: p.volume, note: p.papers + (p.papers === 1 ? " paper" : " papers"),
  }));
  const measured = trend.filter(p => p.attempted);
  const rates = measured.map(p => Math.round(100 * p.correct / p.attempted));
  const change = rates.length > 1 ? rates.at(-1)! - rates[0] : null;
  const subjectsByAccuracy = [...subjects].map(([label, s]) => ({ label, correct: s.right, attempted: s.total }))
    .sort((a, b) => (a.correct / a.attempted || 0) - (b.correct / b.attempted || 0));
  const focus = subjectsByAccuracy.find(s => s.attempted > s.correct);
  const periodLabel = evolutionPeriods.find(p => p.value === String(days))!.label;
  const pace = summary.answered ? Math.round(summary.seconds / summary.answered) : null;
  return (
    <div className="studio-stack evolution-page">
      <header className="evo-hero">
        <div>
          <h1>My <em>Evolution</em></h1>
          <p>{dream?.exam.shortName || dream?.exam.name || "Choose a dream"} · {readiness?.streak ?? 0} day streak</p>
          <GoalPicker book={book} />
        </div>
        <img src="/brand/studio-art/evolution.svg" alt="" draggable={false} />
        <div className="evo-index">
          <div>
            <small>Preparation index</small>
            <strong>{score === null ? "—" : score + "/100"}</strong>
            <small>Practice habits &amp; accuracy</small>
          </div>
          <div aria-hidden="true" className="evo-gauge" style={{ background: "conic-gradient(#dc7593 " + (score ?? 0) + "%, var(--tp-line) 0)" }} />
        </div>
        <details className="index-method">
          <summary>How is my preparation index calculated?</summary>
          <p>This tracks practice for this exam across your latest 60 submissions, regardless of the period selected below. It can’t predict a rank or your chance of passing.</p>
          <ul>{readiness?.components.map(c => <li key={c.key}>
            <b>{c.label} · {c.value}/{c.max}</b><span>{c.detail}</span>
          </li>)}</ul>
          <p>Each part is rounded to the nearest point. Full points take 100% accuracy, 10 active days in the last 14, 200 attempted questions and a 14-day streak.</p>
        </details>
      </header>
      <section className="studio-panel latest-coach">
        <div className="coach-heading">
          <EVA compact state="encouraging" />
          <h2>EVA Insight</h2>
          <small>{latest ? "Latest " + (latest.fullMock ? "full mock" : "paper") : "Your starting point"}</small>
        </div>
        {latest ? <>
          <div className="coach-score">
            <strong>{latest.marks} / {latest.maxMarks}</strong>
            <b>{Number(latest.scorePercent.toFixed(1))}% score</b>
            <span>{latest.correctCount} correct · {latest.incorrectCount} incorrect · {latest.unansweredCount} skipped</span>
          </div>
          {readiness.sampledPapers === 1 && <p>Your first paper sets your baseline. Compare your next paper of the same length and difficulty against it.</p>}
          {readiness.coachSummary && <p>{readiness.coachSummary}</p>}
          <p>{studyPrescription(latest, exam?.dailyMinutes ?? 30, dream?.date, today)}</p>
          <Link className="studio-action" href={"/app/daily/" + readiness.latestId + "/result#review"}>Review latest answers</Link>
        </> : <p>Submit a paper to see your marks and your first study recommendation here.</p>}
      </section>
      <div className="report-heading">
        <div><h2>Practice summary</h2><p>{total} {total === 1 ? "paper" : "papers"} · {periodLabel} · Redos excluded</p></div>
        <EvolutionPeriod days={days} />
      </div>
      <div className="report-totals">
        {[
          ["Answer accuracy", accuracy === null ? "—" : accuracy + "%", summary.right + " correct"],
          ["Attempted", summary.answered, "of " + (summary.answered + summary.skipped) + " questions"],
          ["Average pace", pace === null ? "—" : pace + " s", "per answer"],
          ["Active days", summary.activeDays + " / " + days, "with submissions"],
        ].map(([label, value, detail]) => <div key={label} className="studio-panel">
          <span>{label}</span><strong>{value}</strong><small>{detail}</small>
        </div>)}
      </div>
      {total ? <>
        <section className="studio-panel report-history">
          <h2>{days === 1 ? "Accuracy by paper" : "Daily accuracy"}</h2>
          <p>Each bar shows the share of attempted questions you got right. Skipped questions are excluded.</p>
          {change === null ? <p className="report-reading">{rates.length ? "This is your baseline for this period. A second result will show how your accuracy changes." : "There are no attempted answers to compare yet."}</p>
            : <p className="report-reading">From {measured[0].label} to {measured.at(-1)!.label}, accuracy {change === 0 ? "held steady at " + rates[0] + "%" : (change > 0 ? "rose " : "fell ") + Math.abs(change) + " percentage " + (Math.abs(change) === 1 ? "point" : "points") + " (" + rates[0] + "% to " + rates.at(-1) + "%)"}.</p>}
          <PerformanceChart points={trend.reverse()} title="Answer accuracy, most recent first" />
        </section>
        <section className="studio-panel report-details">
          <div>
            <h2>Subject accuracy</h2>
            <p>{focus ? "Start with " + focus.label + ". Review the " + (focus.attempted - focus.correct) + " missed " + (focus.attempted - focus.correct === 1 ? "answer" : "answers") + " in that subject." : "Correct answers as a share of attempts in each subject."}</p>
            <PerformanceChart points={subjectsByAccuracy} title="Accuracy by subject" />
          </div>
          <div>
            <h2>Question outcomes</h2>
            <p>All {summary.answered + summary.skipped} questions in this period</p>
            <Distribution items={[
              { label: "Correct", value: summary.right },
              { label: "Incorrect", value: summary.answered - summary.right },
              { label: "Skipped", value: summary.skipped },
            ]} />
            <p>Average pace uses total time on these papers divided by the number of answers you gave.</p>
          </div>
        </section>
      </> : <section className="studio-panel"><h2>No submissions in this period</h2>
        <p>Choose a longer period or take a paper in Training Arena.</p>
      </section>}
      <Link className="studio-action" href="/app/achievements">View achievements</Link>
    </div>
  );
}
