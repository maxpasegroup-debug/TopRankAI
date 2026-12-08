import { ChapterNav } from "@/components/platform/ChapterNav";
import Link from "next/link";
import { Icon } from "./Icon";
import { ExamIdentity } from "./ExamIdentity";
import { getExamGuide } from "@/data/exam-guides";
import { directoryHref, type DirectoryExam } from "@/shared/exam-directory";

export function ExamGuideHero({ exam }: { exam: DirectoryExam }) {
  const guide = getExamGuide(exam);
  return <>
    <header className="tp-guide-hero">
      <nav aria-label="Breadcrumb" className="tp-guide-breadcrumb"><Link href="/exams">Exams</Link><Icon name="chevron-right" size={14}/><Link href={directoryHref({category:exam.category})}>{exam.categoryName}</Link></nav>
      <ExamIdentity category={exam.category} slug={exam.code} code={exam.preparation?.shortName ?? exam.code} subjects={guide.syllabus.map(subject => subject.title)} state={exam.state}/>
      <div className="tp-guide-hero-grid">
        <div className="tp-guide-intro">
          <span className="tp-section-label">{exam.state ? exam.state.toUpperCase()+" · " : ""}{exam.kind==="family" ? "EXAM FAMILY GUIDE" : exam.kind==="qualification" ? "QUALIFICATION GUIDE" : "YOUR EXAM GUIDE"}</span>
          <h1>{exam.name}</h1><p>{exam.summary}</p>
          <div className="tp-guide-authority"><Icon name="landmark" size={20}/><div><span>Conducting body</span><strong>{exam.authority}</strong></div></div>
          <div className="tp-guide-actions"><Link className="tp-btn tp-btn-lg" href={exam.preparation ? "/register?exam="+encodeURIComponent(exam.preparation.code) : "/register"}>{exam.preparation ? "Start preparing" : "Create your study account"}<Icon name="arrow-right" size={18}/></Link><a href="#guide-syllabus" className="tp-text-link">Explore the syllabus <Icon name="chevron-down" size={16}/></a></div>
          <p className="tp-guide-availability">{exam.preparation ? "Daily practice is available on TopRank. Choose your level when you sign up." : "Explore this guide freely. Practice for this exam is not yet available; registration lets you choose from currently supported exams."}</p>
        </div>

      </div>
      <dl className="tp-guide-facts">{guide.keyFacts.slice(0,4).map(fact=><div key={fact.label}><dt>{fact.label}</dt><dd>{fact.value}</dd></div>)}</dl>
    </header>
    <ChapterNav label="On this exam page" chapters={[
      { id: "guide-overview", label: "Overview" }, { id: "guide-stages", label: "Selection stages" },
      { id: "guide-syllabus", label: "Subjects & syllabus" }, { id: "guide-plan", label: "Study approach" },
      { id: "guide-questions", label: "Common questions" },
      ...(exam.preparation ? [{ id: "practice-details", label: "TopRank practice" }] : []),
    ]} />
  </>;
}
