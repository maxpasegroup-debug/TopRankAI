import Image from "next/image";
import { ExamSymbol } from "@/components/platform/ExamIdentity";
import Link from "next/link";
import { Icon } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";
import { HomeQuestions } from "@/components/platform/HomeQuestions";
import { getPlatformStats } from "@/server/platform/public";
import { getExamDirectory } from "@/server/platform/exam-directory";

export const dynamic = "force-dynamic";

const dailySteps = [
  { number: "01", title: "Know your next move.", body: "Choose your exam and see the syllabus, paper pattern and topics that matter.", label: "Find your exam", href: "/exams", icon: "compass" as const },
  { number: "02", title: "Put your knowledge to work.", body: "Build a routine with timed papers and focused study. A little progress, every day.", label: "See how practice works", href: "/how-it-works#step-2", icon: "pen" as const },
  { number: "03", title: "Come back stronger.", body: "Understand your answers, revisit weak topics and see what your effort adds up to.", label: "Understand your progress", href: "/progress-method", icon: "chart" as const },
];

export default async function HomePage() {
  const [stats, directory] = await Promise.all([getPlatformStats(), getExamDirectory()]);
  return (
    <PublicShell className="tp-home-next">
      <div className="tp-new-landing">
        <section className="tp-future-hero relative isolate grid gap-0 overflow-hidden" aria-labelledby="future-title">
          <div className="tp-future-visual">
          <Image
            src="/brand/future-campus.webp"
            alt="Three Indian adult learners walking together with notebooks in a sunlit campus courtyard"
            fill unoptimized loading="eager" fetchPriority="high"
            className="tp-future-image"
          />
          </div>
          <div className="tp-future-wash absolute inset-0" aria-hidden="true" />
          <div className="tp-future-copy relative z-10 flex flex-col justify-center px-[var(--page-gutter)]">
            <span className="tp-future-eyebrow"><span /> FOR EVERY KIND OF AMBITION</span>
            <h1 id="future-title">Your future.<br /><em>Starts here.</em></h1>
            <p>From the exam you dream of clearing<br className="hidden sm:block" /> to the work that gets you there.</p>
            <div className="tp-future-actions flex flex-wrap items-center gap-5">
              <Link className="tp-btn" href="/register">Start preparing <Icon name="arrow-right" size={20} /></Link>
              <a className="tp-future-explore" href="#find-your-exam">Find your exam <Icon name="chevron-down" size={17} /></a>
            </div>
            <div className="tp-future-proof flex items-center gap-2"><Icon name="check" size={15} /> Free to start. A pace of your own.</div>
          </div>
          <div className="tp-future-caption absolute z-10 hidden lg:block"><span>Different journeys.</span><strong>The same determination.</strong></div>
          <nav className="tp-starting-lines relative z-10 grid gap-0" aria-label="Featured exam pathways">
            <div className="tp-starting-intro"><span>YOUR STARTING LINE</span><strong>Where will you go?</strong></div>
            <Link href="/exams?category=civil-services-psc" className="tp-starting-link group">
              <Icon name="landmark" size={29} />
              <div><strong>PSC & civil services</strong><span>A future in public service</span></div>
              <Icon name="arrow-right" size={24} className="transition-transform group-hover:translate-x-1" />
            </Link>
            <Link href="/exams/nda" className="tp-starting-link group">
              <Icon name="shield" size={29} />
              <div><strong>NDA & naval academy</strong><span>Prepare for a life in uniform</span></div>
              <Icon name="arrow-right" size={24} className="transition-transform group-hover:translate-x-1" />
            </Link>
          </nav>
        </section>

        <section id="find-your-exam" className="tp-discover px-[var(--page-gutter)] py-16 lg:py-24" aria-labelledby="discover-title">
          <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-20">
            <div><span className="tp-section-label">FIND YOUR DIRECTION</span><h2 id="discover-title" className="tp-editorial-title mt-5">So many possibilities.<br /><em>One place to begin.</em></h2></div>
            <div>
              <p className="mb-6 max-w-[510px] text-sm leading-7 text-muted">Explore entrance tests, recruitment exams and state-level pathways across India. Find the exam that belongs in your next chapter.</p>
              <form action="/exams#results" method="get" role="search" className="tp-home-search flex items-center gap-3">
                <Icon name="search" size={23} className="shrink-0 text-brand" />
                <label className="tp-sr" htmlFor="home-exam-search">Search Indian exams</label>
                <input id="home-exam-search" name="q" placeholder="Try PSC, NDA, NEET or your state" className="min-w-0 flex-1" />
                <button type="submit" aria-label="Search exams"><Icon name="arrow-right" size={23} /></button>
              </form>
            </div>
          </div>
          <div className="tp-pathway-index mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {directory.categories.map((category) => (
              <Link key={category.slug} href={`/exams?category=${category.slug}`} className="tp-pathway-row group flex items-center gap-4">
                <span className="tp-pathway-symbol"><ExamSymbol category={category.slug} size={25}/></span>
                <div className="min-w-0 flex-1"><h3>{category.name}</h3><p>{category.count} exam {category.count === 1 ? "pathway" : "pathways"}</p></div>
                <Icon name="arrow-right" size={20} className="shrink-0 transition-transform group-hover:-rotate-45" />
              </Link>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-muted">National exams. State pathways. Your ambition.</span>
            <Link className="tp-text-link" href="/exams">Explore the exam directory <Icon name="arrow-right" size={18} /></Link>
          </div>
        </section>

        <section className="tp-purpose px-[var(--page-gutter)] py-14 lg:py-20" aria-labelledby="purpose-title">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
            <div><span className="tp-section-label">PREPARATION WITH PURPOSE</span><h2 id="purpose-title" className="tp-editorial-title mt-5">More than an exam.<br /><em>A direction for your life.</em></h2></div>
            <p className="max-w-[350px] text-sm leading-7">A career serving your community. A calling to serve your country. Give that ambition a clear next step.</p>
          </div>
          <Link href="/exams?category=civil-services-psc" className="tp-purpose-row group grid items-center gap-6 py-8 md:grid-cols-[.7fr_1.3fr_auto] lg:py-10">
            <span className="tp-purpose-acronym">PSC</span>
            <div><span className="tp-purpose-overline">PUBLIC SERVICE</span><h3>Make a difference.<br />Start with your preparation.</h3><p>Explore civil services and public service commission pathways across India.</p></div>
            <span className="tp-purpose-arrow"><Icon name="arrow-right" size={28} /></span>
          </Link>
          <Link href="/exams/nda" className="tp-purpose-row group grid items-center gap-6 py-8 md:grid-cols-[.7fr_1.3fr_auto] lg:py-10">
            <span className="tp-purpose-acronym">NDA</span>
            <div><span className="tp-purpose-overline">DEFENCE & LEADERSHIP</span><h3>Lead with purpose.<br />Prepare with discipline.</h3><p>Explore the NDA syllabus, paper structure and your route to focused practice.</p></div>
            <span className="tp-purpose-arrow"><Icon name="arrow-right" size={28} /></span>
          </Link>
        </section>

        <section className="tp-daily-story px-[var(--page-gutter)] py-14 lg:py-16" aria-labelledby="daily-story-title">
          <div className="grid gap-8 md:grid-cols-2 md:items-end">
            <div><span className="tp-section-label">A ROUTINE THAT MOVES YOU FORWARD</span><h2 id="daily-story-title" className="tp-editorial-title mt-5">Small steps.<br /><em>Serious progress.</em></h2></div>
            <p className="max-w-[400px] text-sm leading-7 text-muted md:justify-self-end">You bring the commitment. TopRank connects what to study, where to practise and what to improve next.</p>
          </div>
          <div className="tp-daily-timeline mt-10 grid gap-5 lg:grid-cols-3">
            {dailySteps.map(step => (
              <article key={step.number} className="tp-daily-step">
                <div className="tp-step-rule"><span>{step.number}</span><Icon name={step.icon} size={24} /></div>
                <h3 className="mt-7">{step.title}</h3>
                <p className="mt-4">{step.body}</p>
                <Link href={step.href} className="tp-text-link mt-6">{step.label}<Icon name="arrow-right" size={17} /></Link>
              </article>
            ))}
          </div>
          <div className="tp-evidence-strip mt-8 grid grid-cols-2 gap-8 md:grid-cols-4">
            {[[stats.exams, "Preparation pathways"], [stats.topics.toLocaleString("en-IN"), "Syllabus topics"], [stats.questions.toLocaleString("en-IN"), "Reviewed questions"], [directory.exams.length, "Directory entries"]].map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}
          </div>
        </section>

        <HomeQuestions />

        <section className="tp-next-chapter px-[var(--page-gutter)] py-16 lg:py-24" aria-labelledby="next-chapter-title">
          <span className="tp-section-label">YOUR FIRST ATTEMPT. YOUR FRESH START. YOUR COMEBACK.</span>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-10">
            <h2 id="next-chapter-title" className="tp-editorial-title">You have a goal.<br /><em>Let’s give it a plan.</em></h2>
            <Link className="tp-btn" href="/register">Make today your starting point <Icon name="arrow-right" size={21} /></Link>
          </div>
        </section>
      </div>
    </PublicShell>
  );
}
