import Link from "next/link";
import { ExamGuideHero } from "@/components/platform/ExamGuideHero";
import { ExamGuideBody } from "@/components/platform/ExamGuideBody";
import { ExamOverview } from "@/components/platform/ExamOverview";
import { getDirectoryExam, getExamDirectory } from "@/server/platform/exam-directory";
import { canonicalExamCode } from "@/shared/exam-directory";
import { notFound } from "next/navigation";
import { Icon } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";
import { getPublicExam } from "@/server/platform/public";
import { sectionMarkLabel } from "@/server/platform/patterns";
import { formatDate } from "@/server/platform/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const exam = await getDirectoryExam(code);
  return exam ? { title: exam.name, description: exam.summary } : { title: "Exam not found" };
}

export default async function ExamDetailPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const data = await getPublicExam(canonicalExamCode(code));
  if (!data) {
    const entry = await getDirectoryExam(code);
    if (!entry) notFound();
    const related = (await getExamDirectory()).exams.filter(item => item.category === entry.category && item.code !== entry.code).sort((a,b) => Number(Boolean(b.preparation))-Number(Boolean(a.preparation))).slice(0,3);
    return <ExamOverview exam={entry} related={related}/>;
  }
  const { exam, subjects, dates, topicCount } = data;
  const entry = await getDirectoryExam(code);
  if (!entry) notFound();

  return (
    <PublicShell className="tp-exam-detail-page">
      <ExamGuideHero exam={entry}/>
      <ExamGuideBody exam={entry}/>
      <section id="practice-details" className="tp-exam-section tp-practice-detail">
        <div className="tp-shell">
          <span className="tp-section-label">AVAILABLE ON TOPRANK</span>
          <div className="tp-guide-section-head"><div><h2>Put your preparation into practice.</h2><p className="tp-small tp-muted">{topicCount.toLocaleString("en-IN")} syllabus topics · {exam.questionCount} reviewed questions · {exam.parts.length || 1} paper variants</p></div>
          <Link className="tp-btn" href={"/register?exam="+encodeURIComponent(exam.code)}>Start preparing <Icon name="arrow-right" size={18}/></Link></div>
          <p className="tp-small tp-muted">Choose your level and daily schedule in your account. Full mocks follow verified patterns when the reviewed question bank covers every section; shorter practice sets are clearly labelled.</p>
        </div>
      </section>

      {exam.parts.length ? (
        <section className="tp-exam-section">
          <div className="tp-shell">
            <span className="tp-eyebrow">Paper pattern</span>
            <h2 style={{ fontSize: 28, margin: "12px 0 18px", letterSpacing: "-0.03em" }}>Choose the paper that matches your goal</h2>
            <div className="tp-paper-variants tp-pattern-list">
              {exam.parts.map((part) => (
                <article className="tp-pattern-row grid gap-6 py-7 md:grid-cols-2" key={part.code}>
                  <div className="tp-row-between tp-wrap tp-gap-8">
                    <h3 style={{ fontSize: 17 }}>{part.name}</h3>
                    <span className={`tp-pill ${part.verified ? "tp-pill-ok" : "tp-pill-warn"}`}>
                      {part.verified ? "Verified pattern" : "Needs verification"}
                    </span>
                  </div>
                  <p className="tp-xs tp-faint" style={{ marginTop: 4 }}>
                    {part.totalQuestions} questions · {part.totalMarks} marks · {part.durationMinutes} minutes
                  </p>
                  {part.description ? <p className="tp-small tp-muted" style={{ marginTop: 8 }}>{part.description}</p> : null}
                  <div className="tp-stack tp-gap-6 tp-mt-12">
                    {part.sections.map((section) => (
                      <div className="tp-snapshot-row tp-xs" key={section.name}>
                        <span className="tp-muted">{section.name}</span>
                        <span style={{ fontWeight: 600 }}>
                          {section.questionCount} Q · {sectionMarkLabel(section)}
                        </span>
                      </div>
                    ))}
                  </div>
                  {part.sourceUrl ? (
                    <a className="tp-link tp-xs" href={part.sourceUrl} target="_blank" rel="noopener noreferrer" style={{ display: "inline-block", marginTop: 12 }}>
                      Official source
                    </a>
                  ) : null}
                </article>
              ))}
            </div>
            {exam.patternNote ? <div className="tp-note tp-mt-16">{exam.patternNote}</div> : null}
          </div>
        </section>
      ) : null}

      <section className="tp-exam-section">
        <div className="tp-shell">
          <div className="tp-grid tp-grid-2" style={{ alignItems: "start" }}>
            <div>
              <span className="tp-eyebrow">Syllabus</span>
              <h2 style={{ fontSize: 28, margin: "12px 0 18px", letterSpacing: "-0.03em" }}>What this paper covers</h2>
              {subjects.length ? subjects.map((subject) => (
                <details className="tp-unit" key={subject.name}>
                  <summary className="tp-unit-head">
                    <Icon name="chevron-right" className="tp-unit-chevron" />
                    <h3>{subject.name}</h3>
                    <span className="tp-pill">{subject.units.length} units</span>
                  </summary>
                  <div className="tp-unit-body">
                    {subject.units.map((unit) => (
                      <div className="tp-chapter" key={unit.title}>
                        <h4>{unit.title}</h4>
                        <div className="tp-small tp-muted">{unit.chapters} chapters · {unit.topics} topics</div>
                      </div>
                    ))}
                  </div>
                </details>
              )) : (
                <div className="tp-empty">
                  <h3>Syllabus is being mapped</h3>
                  <p>Topics for this exam have not been published yet. The daily paper uses the existing reviewed question bank.</p>
                </div>
              )}
            </div>

            <div>
              <span className="tp-eyebrow">Dates</span>
              <h2 style={{ fontSize: 28, margin: "12px 0 18px", letterSpacing: "-0.03em" }}>Official calendar</h2>
              {dates.length ? (
                <div className="tp-card">
                  {dates.map((event) => (
                    <div className="tp-list-item" style={{ padding: "16px 20px" }} key={event.id}>
                      <div className="tp-activity-badge"><Icon name="calendar" size={17} /></div>
                      <div className="tp-grow">
                        <div className="tp-activity-title">{event.title}</div>
                        <div className="tp-activity-meta">
                          {formatDate(event.startDate)}{event.endDate ? ` – ${formatDate(event.endDate)}` : ""} · {event.eventType.replace(/_/g, " ").toLowerCase()}
                        </div>
                      </div>
                      <span className={`tp-pill ${event.status === "CONFIRMED" ? "tp-pill-ok" : "tp-pill-warn"}`}>{event.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="tp-card tp-card-pad tp-stack tp-gap-12 tp-calendar-summary">
                  <h3>Awaiting verified dates</h3>
                  <p className="tp-small tp-muted">Candidates preparing for {exam.shortName ?? exam.name} receive a workspace notification when a date is confirmed.</p>
                  {exam.officialUrl ? (
                    <a className="tp-btn tp-btn-soft" href={exam.officialUrl} target="_blank" rel="noopener noreferrer">Check official website</a>
                  ) : null}
                </div>
              )}

            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
