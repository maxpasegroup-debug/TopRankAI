import Link from "next/link";
import type { PublicExam } from "@/server/platform/public";
import { Icon } from "./Icon";

export function ExamCard({ exam }: { exam: PublicExam }) {
  const primaryPart = exam.parts[0] ?? null;
  const paperQuestions = primaryPart?.totalQuestions ?? exam.totalQuestions;
  const paperMinutes = primaryPart?.durationMinutes ?? exam.durationMinutes;
  return <article className="tp-exam-row grid gap-5 border-t border-line py-7 md:grid-cols-[minmax(0,1fr)_170px] md:gap-10">
    <div className="min-w-0">
      <span className="tp-kicker text-brand">{exam.category}</span>
      <h2 className="mt-2 text-[clamp(24px,2.5vw,36px)] font-semibold leading-tight tracking-[-.03em]"><Link href={`/exams/${exam.code.toLowerCase()}`}>{exam.shortName ?? exam.name}</Link></h2>
      {exam.shortName && exam.shortName !== exam.name ? <p className="mt-1 text-xs text-muted">{exam.name}</p>:null}
      <p className="mt-3 max-w-[650px] text-sm leading-relaxed text-muted">{exam.description ?? "Daily papers, syllabus tracking and progress, together in one workspace."}</p>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted">{exam.subjectNames.slice(0,4).map(subject=><span key={subject}>{subject}</span>)}{exam.subjectNames.length>4?<span>+{exam.subjectNames.length-4} more</span>:null}</div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-4 md:flex-col md:items-start md:justify-center">
      <div className="text-sm"><strong>{paperQuestions}</strong> questions <span className="text-muted">· {paperMinutes} min</span><p className="mt-2 text-xs text-muted">+{exam.positiveMarks} / −{exam.negativeMarks}{exam.parts.length>1?` · ${exam.parts.length} papers`:""}</p></div>
      <Link className="tp-text-link" href={`/exams/${exam.code.toLowerCase()}`}>Explore this exam <Icon name="arrow-right" size={18}/></Link>
    </div>
  </article>;
}
