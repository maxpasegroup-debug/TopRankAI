import Link from "next/link";
import { directoryDefaultParts, supportsFullPaper } from "@/server/platform/patterns";
import { ExamPaperFormats } from "./ExamPaperFormats";
import { Icon } from "./Icon";
import { PublicShell } from "./PublicShell";
import { ExamGuideHero } from "./ExamGuideHero";
import { ExamGuideBody } from "./ExamGuideBody";
import { ExamSymbol } from "./ExamIdentity";
import { directoryHref, examHref, hasCoaching, type DirectoryExam } from "@/shared/exam-directory";

export function ExamOverview({ exam, related }: { exam: DirectoryExam; related: DirectoryExam[] }) {
 return <PublicShell className="tp-directory-detail"><ExamGuideHero exam={exam}/><ExamGuideBody exam={exam}/>
 <ExamPaperFormats parts={directoryDefaultParts(exam.code).filter(part=>supportsFullPaper(part,exam.code))}/>
 <section className="tp-guide-related"><div className="tp-guide-section-head"><h2>Keep exploring</h2><Link className="tp-text-link" href={directoryHref({category:exam.category})}>More in {exam.categoryName.toLowerCase()}<Icon name="arrow-right" size={17}/></Link></div><div>{related.map(item=><Link key={item.code} href={examHref(item.code)}><span className="tp-result-symbol"><ExamSymbol category={item.category} size={26}/></span><span><small>{hasCoaching(item) ? "Preparation available" : "Exam guide"}</small><strong>{item.preparation?.shortName ?? item.name}</strong></span><Icon name="arrow-right" size={19}/></Link>)}</div></section>
 </PublicShell>;
}
