import Link from "next/link";
import { ExamCard } from "@/components/platform/ExamCard";
import { ExamSpotlight } from "@/components/platform/ExamSpotlight";
import { Icon, type IconName } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";
import { getPlatformStats, getPublicCatalogue } from "@/server/platform/public";

export const dynamic = "force-dynamic";

const features: { icon: IconName; title: string; body: string }[] = [
  { icon: "calendar", title: "Make every day count.", body: "Build your rhythm with a fresh daily paper from the reviewed question bank, following your exam’s marking rules." },
  { icon: "target", title: "Know where you stand.", body: "See your marks, accuracy and topic breakdowns from actual attempts. Clear feedback for your next study session." },
  { icon: "book", title: "Give every topic a plan.", body: "Follow your exam’s syllabus, study the explanations and bring missed concepts back into your revision queue." },
  { icon: "chart", title: "See your effort add up.", body: "Track your consistency, syllabus coverage and readiness. Earn milestones through the work you put in." },
];

const steps = [
  { title: "Choose your direction", body: "Pick your exams and a preparation level that meets you where you are." },
  { title: "Put it into practice", body: "Take your daily timed paper. Answer, flag and revisit before the clock runs out." },
  { title: "Learn from the result", body: "Understand your score and work through the explanations, topic by topic." },
  { title: "Come back stronger", body: "Follow your revision queue and turn today’s learning into tomorrow’s progress." },
];

export default async function HomePage() {
  const [stats, catalogue] = await Promise.all([getPlatformStats(), getPublicCatalogue()]);
  const featured = catalogue.exams.slice(0, 6);

  return (
    <PublicShell>
      <section className="tp-home-hero">
        <div className="tp-shell tp-home-hero-grid">
          <div className="tp-home-intro" data-reveal>
            <span className="tp-eyebrow">For the ambition in you</span>
            <h1>Your next chapter.<br /><span>Your top rank.</span></h1>
            <p className="tp-lede">From PSC to NDA and beyond, turn a big goal into a clear daily plan. Learn with purpose. Practise with focus. See how far you can go.</p>
            <div className="tp-home-actions">
              <Link href="/register" className="tp-btn tp-btn-lg">Start your preparation <Icon name="arrow-right" size={18} /></Link>
              <Link href="/how-it-works" className="tp-text-link"><span className="tp-play-icon"><Icon name="play" size={14} /></span> See how it works</Link>
            </div>
            <div className="tp-home-assurance"><span><Icon name="check" size={15} /> Free to get started</span><span><Icon name="check" size={15} /> Your pace. Your progress.</span></div>
          </div>
          <div className="tp-home-pathways" data-reveal>
            <div className="tp-pathway-caption"><span>YOUR AMBITION, IN FOCUS</span><span>01 / 02</span></div>
            <ExamSpotlight />
            <div className="tp-pathway-note"><span className="tp-pathway-note-icon"><Icon name="spark" size={18} /></span><p>A little progress, every day.<br /><strong>That’s how big things begin.</strong></p><span className="tp-pathway-line" /></div>
          </div>
        </div>
      </section>

      <section className="tp-proof-strip" aria-label="Platform at a glance">
        <div className="tp-shell tp-proof-grid">
          <p>ONE PLATFORM.<br /><strong>So many possibilities.</strong></p>
          {[[stats.exams, "Exam pathways"], [stats.topics.toLocaleString("en-IN"), "Syllabus topics"], [stats.questions.toLocaleString("en-IN"), "Reviewed questions"], [stats.categories, "Exam categories"]].map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
        </div>
      </section>

      <section className="tp-section tp-home-features">
        <div className="tp-shell">
          <div className="tp-editorial-heading" data-reveal><div><span className="tp-eyebrow">Preparation, with a purpose</span><h2>Less overwhelm.<br />More forward.</h2></div><p className="tp-lede">Your syllabus, practice and progress, together in one place. So you can spend less time figuring out what’s next, and more time getting there.</p></div>
          <div className="tp-home-feature-grid">
            {features.map((feature, index) => <article className="tp-home-feature" key={feature.title} data-reveal><div className="tp-row-between"><span className="tp-feature-icon"><Icon name={feature.icon} size={24} /></span><span className="tp-feature-number">0{index + 1}</span></div><h3>{feature.title}</h3><p>{feature.body}</p></article>)}
          </div>
        </div>
      </section>

      <section className="tp-section tp-routine-section">
        <div className="tp-shell tp-routine-grid">
          <div className="tp-routine-board" data-reveal>
            <div className="tp-routine-board-head"><span><Icon name="calendar" size={18} /> YOUR DAILY RHYTHM</span><span className="tp-routine-dot" /></div>
            <h3>Small steps.<br /><span>Serious progress.</span></h3>
            <div className="tp-routine-tasks">
              {[{ icon: "book" as const, title: "Learn something new", detail: "Your syllabus. One topic at a time." }, { icon: "pen" as const, title: "Give it your best attempt", detail: "Focused, exam-style practice." }, { icon: "refresh" as const, title: "Make the learning stick", detail: "Review. Understand. Return." }].map((task, index) => <div className="tp-routine-task" key={task.title}><span><Icon name={task.icon} size={20} /></span><div><strong>{task.title}</strong><small>{task.detail}</small></div><b>0{index + 1}</b></div>)}
            </div>
            <div className="tp-routine-board-foot"><Icon name="target" size={18} /> Built around your goals, at your level.</div>
          </div>
          <div data-reveal><span className="tp-eyebrow">The TopRank way</span><h2 className="tp-routine-title">A plan you can<br />come back to.</h2><div className="tp-home-steps">{steps.map((step, index) => <div className="tp-home-step" key={step.title}><span>0{index + 1}</span><div><h3>{step.title}</h3><p>{step.body}</p></div></div>)}</div><Link href="/how-it-works" className="tp-text-link">Get to know your workspace <Icon name="arrow-right" size={17} /></Link></div>
        </div>
      </section>

      <section className="tp-section">
        <div className="tp-shell">
          <div className="tp-editorial-heading" data-reveal><div><span className="tp-eyebrow">Find your direction</span><h2>One ambition.<br />A world of possibilities.</h2></div><div className="tp-catalogue-intro"><p className="tp-lede">PSC, NDA, engineering, medicine and more. Find the exam you’re working toward.</p><Link className="tp-text-link" href="/exams">Explore all exams <Icon name="arrow-right" size={17} /></Link></div></div>
          <div className="tp-grid tp-grid-3">{featured.map((exam) => <ExamCard exam={exam} key={exam.code} />)}</div>
        </div>
      </section>

      <section className="tp-section tp-final-section">
        <div className="tp-shell"><div className="tp-brand-cta" data-reveal><div><span className="tp-eyebrow">Your future starts with today</span><h2>Big dreams.<br />One first step.</h2><p>Choose your exam. Find your rhythm. Make today count.</p><Link href="/register" className="tp-btn tp-btn-lg tp-btn-paper">Let’s get you started <Icon name="arrow-right" size={18} /></Link></div><div className="tp-cta-art" aria-hidden="true"><span>TOP</span><span>RANK<span className="tp-cta-star">✳</span></span><small>PREPARE. PRACTISE. PROGRESS.</small></div></div></div>
      </section>
    </PublicShell>
  );
}
