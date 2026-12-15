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
import { directoryDefaultParts, sectionMarkLabel, supportsFullPaper } from "@/server/platform/patterns";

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
  const { exam, subjects, topicCount } = data;
  const verifiedParts = (exam.parts.length ? exam.parts : directoryDefaultParts(exam.code)).filter(part => part.verified);
  const coached = verifiedParts.filter(part => supportsFullPaper(part,exam.code));
  const entry = await getDirectoryExam(code);
  if (!entry) notFound();

  return (
    <PublicShell className="tp-exam-detail-page">
      <ExamGuideHero exam={entry}/>
      <ExamGuideBody exam={entry}/>
      <section id="practice-details" className="tp-exam-section tp-practice-detail">
        <div className="tp-shell">
          <span className="tp-section-label">AVAILABLE ON TOPRANK</span>
          <div className="tp-guide-section-head"><div><h2>Put your preparation into practice.</h2><p className="tp-small tp-muted">{topicCount.toLocaleString("en-IN")} syllabus topics · {exam.questionCount} reviewed questions{verifiedParts.length > 0 && ` · ${verifiedParts.length} paper ${verifiedParts.length === 1 ? "variant" : "variants"}`}</p></div>
          <Link className="tp-btn" href={"/register?exam="+encodeURIComponent(exam.code)}>{coached.length ? "Start preparing" : "Save this exam goal"} <Icon name="arrow-right" size={18}/></Link></div>
          <p className="tp-small tp-muted">{coached.length ? "Supported full mock stages: "+coached.map(p=>p.name).join(", ")+". Choose your level and schedule in Dream Book." : "You can save this exam in Dream Book. Full mock coaching is currently unavailable."}</p>
        </div>
      </section>

      {verifiedParts.length ? (
        <section className="tp-exam-section">
          <div className="tp-shell">
            <span className="tp-eyebrow">Paper pattern</span>
            <h2 style={{ fontSize: 28, margin: "12px 0 18px", letterSpacing: "-0.03em" }}>Choose the paper that matches your goal</h2>
            <div className="tp-paper-variants tp-pattern-list">
              {verifiedParts.map((part) => (
                <article className="tp-pattern-row grid gap-6 py-7 md:grid-cols-2" key={part.code}>
                  <div className="tp-row-between tp-wrap tp-gap-8">
                    <h3 style={{ fontSize: 17 }}>{part.name}</h3>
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
                  <p>Check the exam authority’s latest syllabus for the topics to study.</p>
                </div>
              )}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
