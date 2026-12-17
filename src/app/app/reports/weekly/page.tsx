import Link from "next/link";
import { Icon } from "@/components/platform/Icon";
import { requireStudyUser } from "@/server/platform/study-access";
import { getActiveExam } from "@/server/platform/active";
import { getProSubscription } from "@/server/platform/pro";
import { getWeeklyReport, reportRangeLabel, deltaLabel } from "@/server/platform/reports";
import { ProUpsell } from "@/components/platform/app/ProUpsell";
import { formatDate, formatDateTime, toNumber } from "@/server/platform/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "Weekly report card" };

function Stat({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "ok" | "warn" }) {
  return (
    <div className={`tp-stat ${tone === "ok" ? "tp-stat-ok" : tone === "warn" ? "tp-stat-warn" : ""}`}>
      <div className="tp-stat-label">{label}</div>
      <div className="tp-stat-value">{value}</div>
      {note ? <div className="tp-stat-note">{note}</div> : null}
    </div>
  );
}

export default async function WeeklyReportPage() {
  const user = await requireStudyUser();
  const exam = await getActiveExam(user.id);

  if (!exam) {
    return (
      <>
        <div className="tp-page-head"><div><div className="tp-eyebrow">Progress</div><h1>Choose an exam first</h1></div></div>
        <div className="tp-empty">
          <h3>No exam in your plan</h3>
          <p>The weekly report card is calculated per exam from submitted papers.</p>
          <Link className="tp-btn" href="/app/dream-book">Choose exams</Link>
        </div>
      </>
    );
  }

  const pro = await getProSubscription(user.id);

  if (!pro) {
    return (
      <>
        <div className="tp-page-head">
          <div>
            <div className="tp-eyebrow">{exam.shortName ?? exam.name}</div>
            <h1>Weekly report card</h1>
            <p>Seven days of real papers, set against the week before.</p>
          </div>
          <span className="tp-pill">Free plan</span>
        </div>
        <ProUpsell
          title="The weekly report card is part of the paid plans"
          body="Compare your accuracy, marks and time across two weeks of submitted papers. See which subjects improved and which topics to revisit."
          points={["This week compared with last week", "Subject and weak-topic accuracy", "Every paper listed with its score"]}
        />
        <div className="tp-note tp-mt-24">
          The report never estimates a number. A week with no papers is shown as an empty week.
        </div>
      </>
    );
  }

  const report = await getWeeklyReport(user.id, exam, pro.plan === "PRO_MONTHLY");
  const current = report.current;
  const previous = report.previous;
  const accuracyText = (s: typeof current) => s.correct + s.incorrect ? s.accuracy.toFixed(1) + "%" : "—";
  const rows: { label: string; current: string; previous: string }[] = [
    { label: "Papers submitted", current: String(current.papers), previous: String(previous.papers) },
    { label: "Active days", current: `${current.activeDays} of 7`, previous: `${previous.activeDays} of 7` },
    { label: "Questions seen", current: String(current.questions), previous: String(previous.questions) },
    { label: "Accuracy", current: accuracyText(current), previous: accuracyText(previous) },
    { label: "Marks", current: `${current.marksObtained} / ${current.marksTotal}`, previous: `${previous.marksObtained} / ${previous.marksTotal}` },
    { label: "Best score", current: current.papers ? `${current.bestScore.toFixed(0)}%` : "—", previous: previous.papers ? `${previous.bestScore.toFixed(0)}%` : "—" },
    { label: "Time taking papers", current: `${current.studyMinutes} min`, previous: `${previous.studyMinutes} min` },
    { label: "Negative marks lost", current: String(current.negativeMarks), previous: String(previous.negativeMarks) },
    { label: "Average time per question", current: current.questions ? `${current.averageTimePerQuestion}s` : "—", previous: previous.questions ? `${previous.averageTimePerQuestion}s` : "—" },
  ];

  return (
    <>
      <div className="tp-page-head">
        <div>
          <div className="tp-eyebrow">{exam.shortName ?? exam.name} · {reportRangeLabel(report)}</div>
          <h1>Weekly report card</h1>
          <p>Every figure comes from submitted papers. The previous week is shown beside it.</p>
        </div>
        <div className="tp-row tp-gap-8 tp-wrap">
          <Link className="tp-btn tp-btn-ghost" href="/app/evolution">Full analytics</Link>
        </div>
      </div>

      <div className="tp-report-sheet weekly-report">
        <header className="tp-report-head">
          <div>
            <span className="tp-pro-badge"><Icon name="crown" size={13} /> {report.apex ? "Pro · EVA Apex" : "Standard · EVA Focus"}</span>
            <h2>{exam.name}</h2>
            <p>{formatDate(report.from, { weekday: "long", day: "numeric", month: "long" })} to {formatDate(report.to, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          </div>
          <div className="tp-report-head-meta">
            <span><Icon name="flame" size={14} /> {report.streak}-day streak</span>
            <span><Icon name="check" size={14} /> {current.papers} paper{current.papers === 1 ? "" : "s"} this week</span>
            <span><Icon name="clock" size={14} /> Prepared {formatDateTime(new Date())} IST</span>
          </div>
        </header>

        {report.apex && <section className="tp-report-block">
          <h3>Next practice with EVA Apex</h3>
          {report.apex.priorities.length ? <>
            <p>Based on your latest {report.apex.newestFirst.length} submitted {report.apex.newestFirst.length===1?"paper":"papers"} in the past four weeks.</p>
            <ol>{report.apex.priorities.map(t=><li key={t.title}>
              <strong>{t.title}</strong> · {t.missed} incorrect across {t.papers} {t.papers===1?"paper":"papers"} · {t.skipped} skipped.
              {t.papers>=2 ? " Redo one missed question without notes. Try a new example tomorrow." :
               " Explain the correction in your own words, then check it against the solution."}
            </li>)}</ol>
          </> : <p>{report.apex.newestFirst.length ? "No incorrect answers with topic data in your recent papers. Try a timed set on your current topic." : "Submit a paper to see a practice plan based on your mistakes."}</p>}
        </section>}
        {report.weeks.length === 4 && <section className="tp-report-block"><h3>Four-week accuracy trend</h3><div className="tp-table-wrap"><table className="tp-table"><thead><tr><th>Week starting</th><th>Papers</th><th>Attempted accuracy</th></tr></thead><tbody>{report.weeks.map(w => <tr key={w.from.toISOString()}><th>{formatDate(w.from)}</th><td>{w.stats.papers}</td><td>{accuracyText(w.stats)}</td></tr>)}</tbody></table></div></section>}
        <section className="tp-report-insight">
          <Icon name="pulse" size={20} />
          <p>{report.insight}</p>
        </section>

        <div className="tp-grid tp-grid-4 tp-mt-20">
          <Stat label="Accuracy" value={accuracyText(current)} note={deltaLabel(report.delta.accuracy)} tone={report.delta.accuracy === null ? undefined : report.delta.accuracy >= 0 ? "ok" : "warn"} />
          <Stat label="Papers" value={String(current.papers)} note={report.delta.papers === 0 ? "Same as last week" : `${report.delta.papers > 0 ? "+" : ""}${report.delta.papers} vs last week`} />
          <Stat label="Marks" value={`${Math.round(current.marksObtained * 100) / 100}`} note={report.delta.marks === 0 ? "Same as last week" : `${report.delta.marks > 0 ? "+" : ""}${Math.round(report.delta.marks * 100) / 100} vs last week`} />
          <Stat label="Active days" value={`${current.activeDays}/7`} note={`${current.studyMinutes} minutes recorded`} />
        </div>

        <section className="tp-report-block">
          <h3>This week against last week</h3>
          <div className="tp-table-wrap" style={{ border: 0 }}>
            <table className="tp-table tp-report-table">
              <thead>
                <tr><th>Measure</th><th>This week</th><th>Previous week</th></tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.label}>
                    <th>{row.label}</th>
                    <td>{row.current}</td>
                    <td className="tp-faint">{row.previous}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="tp-report-columns">
          <section className="tp-report-block">
            <h3>Subject accuracy</h3>
            {report.subjects.length ? (
              <div className="tp-stack tp-gap-12">
                {report.subjects.map((subject) => (
                  <div key={subject.name}>
                    <div className="tp-row-between tp-small">
                      <span style={{ fontWeight: 600 }}>{subject.name}</span>
                      <span className="tp-faint">{subject.correct}/{subject.total} · {subject.accuracy.toFixed(1)}%</span>
                    </div>
                    <div className={`tp-meter tp-mt-8 ${subject.accuracy >= 60 ? "tp-meter-ok" : "tp-meter-accent"}`}>
                      <span style={{ width: `${subject.accuracy}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="tp-small tp-muted">No subject was attempted this week.</p>
            )}
          </section>

          <section className="tp-report-block">
            <h3>Topics to revisit</h3>
            {report.weakTopics.length ? (
              <div className="tp-stack tp-gap-10">
                {report.weakTopics.map((topic) => (
                  <div className="tp-row-between tp-gap-12 tp-small" key={topic.title}>
                    <span style={{ fontWeight: 600 }}>{topic.title}</span>
                    <span className={`tp-pill ${topic.accuracy >= 60 ? "tp-pill-warn" : "tp-pill-danger"}`}>{topic.accuracy.toFixed(0)}%</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="tp-small tp-muted">A topic needs at least two attempted questions to appear here.</p>
            )}
          </section>
        </div>

        <section className="tp-report-block">
          <h3>Papers this week</h3>
          {report.papers.length ? (
            <div className="tp-table-wrap" style={{ border: 0 }}>
              <table className="tp-table tp-report-table weekly-papers">
                <thead>
                  <tr><th>Date</th><th>Paper</th><th>Marks</th><th>Accuracy</th><th>Correct</th><th>Wrong</th><th>Skipped</th></tr>
                </thead>
                <tbody>
                  {report.papers.map((paper) => (
                    <tr key={paper.id}>
                      <td data-label="Date">{formatDate(paper.submittedAt, { day: "numeric", month: "short" })}</td>
                      <td data-label="Paper">{paper.dailyExam?.title ?? "Daily paper"}</td>
                      <td data-label="Marks">{toNumber(paper.obtainedMarks)} / {toNumber(paper.totalMarks)}</td>
                      <td data-label="Accuracy">{paper.correctCount + paper.incorrectCount ? toNumber(paper.accuracy).toFixed(1) + "%" : "—"}</td>
                      <td data-label="Correct">{paper.correctCount}</td>
                      <td data-label="Wrong">{paper.incorrectCount}</td>
                      <td data-label="Skipped">{paper.unansweredCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="tp-small tp-muted">No paper was submitted in this window.</p>
          )}
        </section>

        <footer className="tp-report-foot">
          <span>TopRank AI · weekly report card</span>
          <span>Based on {current.papers + previous.papers} submitted paper{current.papers + previous.papers === 1 ? "" : "s"} across two weeks.</span>
        </footer>
      </div>
    </>
  );
}
