import { ChapterNav } from "@/components/platform/ChapterNav";
import Link from "next/link";
import { PublicShell } from "@/components/platform/PublicShell";
import { Icon, type IconName } from "@/components/platform/Icon";

export const metadata = {
  title: "Understand your progress",
  description: "Understand your TopRank exam results, answer accuracy, syllabus coverage and readiness — then turn your next review into a focused study session.",
};

const signals = [
  { title: "Answer accuracy", points: 35, detail: "Correct answers as a share of the questions you attempted.", color: "#8b123c" },
  { title: "Daily attendance", points: 20, detail: "Days with a submitted paper during the last two weeks.", color: "#b84c70" },
  { title: "Syllabus coverage", points: 20, detail: "The proportion of syllabus topics you have marked complete.", color: "#d58ca4" },
  { title: "Question volume", points: 15, detail: "Questions answered in your recent submitted papers.", color: "#72575f" },
  { title: "Study streak", points: 10, detail: "Your current run of consistent preparation.", color: "#b4a1a7" },
];

const nextSteps: { icon: IconName; title: string; body: string }[] = [
  { icon: "pen", title: "Read the whole result", body: "Look at correct, incorrect and skipped answers together. Open the explanation for a question you guessed, even when you got it right." },
  { icon: "search", title: "Find the recurring gap", body: "Use subject accuracy and your revision queue to spot topics that need another look. Compare papers for the same exam and a similar pattern." },
  { icon: "book", title: "Give the next session a purpose", body: "Revisit the related syllabus topic, work through the explanation and try again. Your planner connects mistakes with the topic to revise." },
];

export default function ProgressMethodPage() {
  return <PublicShell className="tp-progress-method">
    <section className="tp-progress-hero px-[var(--page-gutter)]" aria-labelledby="progress-title">
      <div className="tp-progress-hero-copy">
        <span className="tp-progress-eyebrow"><Icon name="chart" size={17} /> YOUR EFFORT, MADE VISIBLE</span>
        <h1 id="progress-title">More than a result.<br /><span>A way forward.</span></h1>
        <p>Know what is improving, see what needs attention and make your next study session count.</p>
        <p className="tp-progress-hero-note">Your progress belongs to your exam and your own preparation. It starts with the work you record on TopRank.</p>
        <div className="tp-progress-actions">
          <Link className="tp-btn" href="/register">Start your preparation <Icon name="arrow-right" size={18} /></Link>
          <a className="tp-text-link" href="#read-your-results">Understand your results <Icon name="chevron-down" size={17} /></a>
        </div>
      </div>

      <figure className="tp-progress-report">
        <figcaption className="tp-progress-report-head"><span><Icon name="layers" size={18} /> THE READINESS FRAMEWORK</span><span>How it adds up</span></figcaption>
        <div className="tp-progress-report-body">
          <div className="tp-progress-ring" role="img" aria-label="Readiness combines five signals: accuracy 35 points, attendance 20, syllabus coverage 20, question volume 15 and streak 10.">
            <div><span>FIVE SIGNALS</span><strong>100</strong><span>POSSIBLE POINTS</span></div>
          </div>
          <div className="tp-progress-signal-key">{signals.map(signal => <div key={signal.title}><span className="tp-progress-dot" style={{ background: signal.color }} /><span>{signal.title}</span><strong>{signal.points}<small> pts</small></strong></div>)}</div>
        </div>
        <div className="tp-progress-report-note"><Icon name="info" size={17} /><p>This explains the scoring framework. Your personal readiness appears in your workspace after you start preparing.</p></div>
      </figure>
    </section>

    <ChapterNav label="Progress guide sections" chapters={[{id:"read-your-results",label:"Read your result"},{id:"readiness-score",label:"Readiness score"},{id:"after-a-paper",label:"After a paper"}]} />
    <section id="read-your-results" className="tp-progress-results px-[var(--page-gutter)]" aria-labelledby="results-title">
      <div className="tp-progress-section-heading">
        <div><span className="tp-progress-eyebrow">READ YOUR RESULTS CLEARLY</span><h2 id="results-title">A score tells one part.<br />Accuracy tells another.</h2></div>
        <p>Use both to understand your attempt. Marks follow the paper’s marking scheme; accuracy looks at the answers you chose to attempt.</p>
      </div>
      <div className="tp-progress-example">
        <div className="tp-progress-example-intro"><span className="tp-progress-eyebrow">A WORKED EXAMPLE</span><h3>One paper.<br />Two useful measures.</h3><p>Imagine a 10-question practice paper: +2 for a correct answer, −0.5 for a wrong answer and no penalty for skipping.</p><div className="tp-progress-answer-strip"><span><strong>6</strong> correct</span><span><strong>2</strong> wrong</span><span><strong>2</strong> skipped</span></div><small>Illustration only · not a learner’s result</small></div>
        <div className="tp-progress-example-measure"><span className="tp-progress-measure-label"><Icon name="target" size={20} /> ANSWER ACCURACY</span><strong>75<small>%</small></strong><p className="tp-progress-equation">6 correct ÷ 8 attempted × 100</p><p>Three out of every four attempted answers were correct. The two skipped questions are excluded from accuracy.</p></div>
        <div className="tp-progress-example-measure"><span className="tp-progress-measure-label"><Icon name="pen" size={20} /> PAPER SCORE</span><strong>11<small> / 20</small></strong><p className="tp-progress-equation">(6 × 2) − (2 × 0.5) = 11 marks</p><p>Negative marking reduces the marks earned. Here the paper score is 55%, even though answer accuracy is 75%.</p></div>
      </div>
    </section>

    <section id="readiness-score" className="tp-progress-framework px-[var(--page-gutter)]" aria-labelledby="framework-title">
      <div className="tp-progress-framework-intro"><span className="tp-progress-eyebrow">THE BIGGER PICTURE</span><h2 id="framework-title">Build confidence<br />across the syllabus.</h2><p>Readiness brings accuracy, practice, coverage and consistency together. It helps you notice an uneven preparation routine and decide where to focus.</p><div className="tp-progress-meaning"><Icon name="compass" size={24} /><p>Use it as a preparation guide. It is not an official rank, cutoff prediction or guarantee of selection.</p></div></div>
      <div className="tp-progress-signals">
        {signals.map((signal, index) => <article key={signal.title}><span className="tp-progress-signal-number">0{index + 1}</span><div><h3>{signal.title}</h3><p>{signal.detail}</p></div><span className="tp-progress-signal-weight">{signal.points}<small>points</small></span></article>)}
        <details className="tp-progress-calculation"><summary>How the points are calculated <Icon name="plus" size={17} /></summary><div><p>Accuracy contributes up to 35 points. Attendance reaches 20 points at 10 completed-paper days within the last 14 days. Question volume reaches 15 points at 200 answered questions. Completed syllabus topics contribute up to 20 points, and a 14-day streak contributes up to 10.</p><p>Attempt-based readiness uses your latest 60 submitted papers for that exam. Your readiness components are shown separately in Analytics, so you can see what contributes to the total.</p></div></details>
      </div>
    </section>

    <section id="after-a-paper" className="tp-progress-next px-[var(--page-gutter)]" aria-labelledby="next-title">
      <div className="tp-progress-section-heading"><div><span className="tp-progress-eyebrow">TURN INSIGHT INTO ACTION</span><h2 id="next-title">Your review is where<br />the next improvement begins.</h2></div><p>A result is most useful when it leads to a small, specific next step. Make room for review in every preparation day.</p></div>
      <ol className="tp-progress-next-steps">{nextSteps.map((step, index) => <li key={step.title}><span className="tp-progress-step-icon"><Icon name={step.icon} size={24} /></span><span className="tp-progress-step-index">0{index + 1}</span><h3>{step.title}</h3><p>{step.body}</p></li>)}</ol>
      <div className="tp-progress-trust-note"><Icon name="shield" size={21} /><p><strong>Your marks come from the answer key.</strong> AI may help explain results and suggest a study plan. It does not decide the marks or accuracy of your objective paper.</p><Link className="tp-text-link" href="/how-it-works#step-3">See how scoring works <Icon name="arrow-right" size={17} /></Link></div>
    </section>

    <section className="tp-progress-cta px-[var(--page-gutter)]"><div><span className="tp-progress-eyebrow">ONE USEFUL SESSION AT A TIME</span><h2>Start where you are.<br />See where you can go.</h2><p>Choose your exam and begin building a preparation record of your own.</p></div><div className="tp-progress-actions"><Link className="tp-btn" href="/register">Create your account <Icon name="arrow-right" size={18} /></Link><Link className="tp-text-link" href="/exams">Find your exam <Icon name="arrow-right" size={17} /></Link></div></section>
  </PublicShell>;
}
