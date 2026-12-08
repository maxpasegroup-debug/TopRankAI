import { PathwayHero } from "@/components/platform/PathwayHero";
import { ExamSymbol } from "@/components/platform/ExamIdentity";
import Link from "next/link";
import { Icon } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";
import { HomeQuestions } from "@/components/platform/HomeQuestions";
import { getPlatformStats } from "@/server/platform/public";
import { getExamDirectory } from "@/server/platform/exam-directory";

export const dynamic = "force-dynamic";

const startingRoutes = [
  {title:"After Class 12",description:"Compare admission routes for law and university courses with higher-secondary recruitment.",exams:[["CLAT UG","clat"],["CUET UG","cuet"],["SSC CHSL","ssc_chsl"]]},
  {title:"With a degree",description:"Explore officer roles in banking, graduate-level railway posts and management admissions.",exams:[["IBPS PO","ibps_po"],["RRB NTPC","rrb_ntpc"],["CAT","cat"]]},
  {title:"With specialist qualifications",description:"Check the subject and training requirements for teaching, research and postgraduate engineering.",exams:[["CTET","ctet"],["UGC NET","ugc_net"],["GATE","gate"]]},
];

const dailySteps = [
  { number: "01", title: "Read the paper pattern.", body: "Check the sections, marks and syllabus for your target exam. Use the topic list to decide what to study before your next paper.", label: "Find your exam", href: "/exams", icon: "compass" as const },
  { number: "02", title: "Sit a timed paper.", body: "Answer under the exam clock. Submit your paper to see how correct answers, errors and skipped questions affected your score.", label: "See how practice works", href: "/how-it-works#step-2", icon: "pen" as const },
  { number: "03", title: "Rework your mistakes.", body: "Review the explanation for a missed question, revisit the topic and check whether your accuracy improves in the next paper.", label: "Understand your progress", href: "/progress-method", icon: "chart" as const },
];

export default async function HomePage() {
  const [stats, directory] = await Promise.all([getPlatformStats(), getExamDirectory()]);
  return (
    <PublicShell className="tp-home-next">
      <div className="tp-new-landing">
        <PathwayHero />

        <section className="starting-routes" aria-labelledby="starting-routes-title">
          <h2 id="starting-routes-title">Explore by qualification</h2>
          <div className="starting-route-list">{startingRoutes.map(route => <article key={route.title}>
            <h3>{route.title}</h3><p>{route.description}</p>
            <nav aria-label={route.title+" guides"}>{route.exams.map(([title,slug])=><Link key={slug} href={"/exams/"+slug}>{title}<Icon name="arrow-right" size={14}/></Link>)}</nav>
          </article>)}</div>
        </section>

        <section id="find-your-exam" className="tp-discover px-[var(--page-gutter)] py-16 lg:py-24" aria-labelledby="discover-title">
          <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:items-end lg:gap-20">
            <div><span className="tp-section-label">FIND YOUR DIRECTION</span><h2 id="discover-title" className="tp-editorial-title mt-5">Find your exam<br /><em>by subject or career.</em></h2></div>
            <div>
              <p className="mb-6 max-w-[510px] text-sm leading-7 text-muted">Explore entrance tests, recruitment exams and state-level pathways across India. Find the exam that belongs in your next chapter.</p>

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
            <span className="text-xs text-muted">{directory.exams.length} exam and recruitment guides</span>
            <Link className="tp-text-link" href="/exams">Explore the exam directory <Icon name="arrow-right" size={18} /></Link>
          </div>
        </section>

        <section className="tp-daily-story px-[var(--page-gutter)] py-14 lg:py-16" aria-labelledby="daily-story-title">
          <div className="grid gap-8 md:grid-cols-2 md:items-end">
            <div><span className="tp-section-label">DAILY PRACTICE</span><h2 id="daily-story-title" className="tp-editorial-title mt-5">From your first paper<br /><em>to your next revision.</em></h2></div>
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
