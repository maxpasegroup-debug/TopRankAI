import Link from "next/link";
import { Icon } from "./Icon";

const questions = [
  { q: "Can I start for free?", a: "Yes. The free Aspirant plan includes daily practice, the learning centre, a planner, revision and core progress tracking. Optional paid plans add higher limits and extra tools." },
  { q: "Can I prepare for more than one exam?", a: "Yes. Choose from the available preparation exams during registration and set your level for each. You can change your exam plan later without losing your previous attempts." },
  { q: "Does every exam in the directory have practice tests?", a: "The directory helps you explore a wider range of exams. Entries marked Preparation available include TopRank practice. Other entries offer an exam guide; they are not advertised as a live course." },
  { q: "What will I do in my daily practice?", a: "Open your scheduled paper, answer the questions and review your result. Full mocks follow a verified exam pattern; shorter practice sets are clearly labelled. Use the feedback and revision queue to decide what to study next." },
  { q: "How are my answers scored?", a: "Your score comes from the answer key and the paper’s marking rules, including any negative marking. AI can help explain your progress, but it does not decide or change your marks." },
  { q: "Who can create an account?", a: "Self-registration is currently available to learners aged 18 and over. Younger learners require a separate verified guardian-consent process; contact us for help with the appropriate account route." },
];
export function HomeQuestions() {
  return <section id="questions" className="tp-home-questions" aria-labelledby="questions-title">
    <div className="tp-questions-intro"><span className="tp-section-label">BEFORE YOU BEGIN</span><h2 id="questions-title" className="tp-editorial-title">A little clarity.<br/><em>A confident start.</em></h2><p>Simple answers to help you take your next step.</p><div className="tp-question-support"><span className="tp-question-support-icon"><Icon name="mail" size={23}/></span><div><strong>Still have a question?</strong><Link href="/contact" className="tp-text-link">We’re here to help <Icon name="arrow-right" size={16}/></Link></div></div></div>
    <div className="tp-answers">{questions.map(item=><details className="tp-answer" key={item.q}><summary>{item.q}<span><Icon name="plus" size={18}/></span></summary><p>{item.a}</p></details>)}</div>
  </section>;
}
