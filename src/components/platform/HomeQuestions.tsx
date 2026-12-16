import Link from "next/link";
import { Icon } from "./Icon";

import { questions } from "@/shared/home-questions";

export function HomeQuestions() {
  return <section id="questions" className="tp-home-questions" aria-labelledby="questions-title">
    <div className="tp-questions-intro"><span className="tp-section-label">BEFORE YOU BEGIN</span><h2 id="questions-title" className="tp-editorial-title">A little clarity.<br/><em>A confident start.</em></h2><p>Simple answers to help you take your next step.</p><div className="tp-question-support"><span className="tp-question-support-icon"><Icon name="mail" size={23}/></span><div><strong>Still have a question?</strong><Link href="/contact" className="tp-text-link">We’re here to help <Icon name="arrow-right" size={16}/></Link></div></div></div>
    <div className="tp-answers">{questions.map(item=><details className="tp-answer" key={item.q}><summary>{item.q}<span><Icon name="plus" size={18}/></span></summary><p>{item.a}</p></details>)}</div>
  </section>;
}
