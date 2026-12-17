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
import { ExamPaperFormats } from "@/components/platform/ExamPaperFormats";
import { directoryDefaultParts, supportsFullPaper } from "@/server/platform/patterns";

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
          <p className="tp-small tp-muted">{coached.length ? "Choose your paper, level and schedule in Dream Book." : "You can save this exam in Dream Book. Full practice papers are currently unavailable."}</p>
        </div>
      </section>

      <ExamPaperFormats parts={coached} note={exam.patternNote} />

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
