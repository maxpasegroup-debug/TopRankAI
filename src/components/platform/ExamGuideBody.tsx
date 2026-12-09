import Link from "next/link";
import { Icon } from "./Icon";
import { getExamGuide } from "@/data/exam-guides";
import type { DirectoryExam } from "@/shared/exam-directory";

export function ExamGuideBody({ exam, workspace = false }: { exam: DirectoryExam; workspace?: boolean }) {
 const guide=getExamGuide(exam);
 return <div className="tp-guide-body">
   <section id="guide-overview" className="tp-guide-section tp-guide-overview">
     <div><span className="tp-section-label">THE BIG PICTURE</span><h2>Is this your<br/><em>next step?</em></h2></div>
     <div><p className="tp-guide-lead">{guide.audience}</p><p>{guide.outcome}</p><div className="tp-guide-scope"><Icon name="info" size={19}/><p>{guide.scopeNote}</p></div></div>
   </section>
   <section id="guide-stages" className="tp-guide-section">
     <div className="tp-guide-section-head"><div><span className="tp-section-label">UNDERSTAND THE ROUTE</span><h2>{guide.contentLevel==="category" ? "How to plan your route" : "Your selection journey"}</h2></div><p>See how the stages fit together before you build your plan.</p></div>
     <ol className="tp-guide-stages">{guide.stages.map((stage,index)=><li key={stage.title}><span>{String(index+1).padStart(2,"0")}</span><h3>{stage.title}</h3><p>{stage.body}</p></li>)}</ol>
   </section>
   <section id="guide-syllabus" className="tp-guide-section">
     <div className="tp-guide-section-head"><div><span className="tp-section-label">WHAT TO FOCUS ON</span><h2>{guide.contentLevel==="category" ? "Subjects to explore" : "Build your subject map"}</h2></div><p>{guide.contentLevel==="category" ? "An introduction to this field. Your exam’s official syllabus determines what to study." : "Start with the core areas, then use the official syllabus to make your checklist."}</p></div>
     <div className="tp-guide-subjects">{guide.syllabus.map((subject,index)=><article id={"guide-subject-" + (index + 1)} key={subject.title}><div><span className="tp-guide-subject-number">{String(index+1).padStart(2,"0")}</span><Icon name="book" size={22}/></div><h3>{subject.title}</h3><ul>{subject.topics.map(topic=><li key={topic}>{topic}</li>)}</ul></article>)}</div>
   </section>
   <section id="guide-plan" className="tp-guide-section tp-guide-plan">
     <div><span className="tp-section-label">TURN INTENT INTO ACTION</span><h2>A clearer way<br/><em>to prepare.</em></h2><p>You do not need to do everything at once. Start with the right priorities and build a routine you can keep.</p><Link className="tp-btn" href={(workspace ? "/app/exams?exam=" : "/register?exam=")+encodeURIComponent(exam.code)}>{workspace ? "Manage my exam plan" : exam.preparation ? "Build my preparation plan" : "Save this exam goal"}<Icon name="arrow-right" size={18}/></Link></div>
     <ol>{guide.studyPlan.map((step,index)=><li key={step.title}><span>{index+1}</span><div><h3>{step.title}</h3><p>{step.body}</p></div></li>)}</ol>
   </section>
   <section id="guide-questions" className="tp-guide-section tp-guide-faq">
     <div><span className="tp-section-label">A LITTLE MORE CLARITY</span><h2>Before you begin</h2><p>Answers for {exam.preparation?.shortName ?? exam.name}.</p></div>
     <div>{guide.faqs.map(faq=><details className="tp-answer" key={faq.q}><summary>{faq.q}<Icon name="plus" size={18}/></summary><p>{faq.a}</p></details>)}</div>
   </section>
   <aside className="tp-guide-sources"><div><Icon name="shield" size={21}/><strong>Know your sources</strong></div><p>Guide reviewed {guide.reviewedAt}. Application dates and eligibility can change. Confirm the current notification before applying.</p><div className="tp-guide-source-links">{guide.sources.map(source=><a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.title}<span aria-hidden="true">↗</span><span className="tp-sr"> (official external source, opens in a new tab)</span></a>)}</div></aside>
 </div>;
}
