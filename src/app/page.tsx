import Image from "next/image";
import Link from "next/link";
import { Icon } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";
import { HomeQuestions } from "@/components/platform/HomeQuestions";
import { getPlatformStats, getPublicCatalogue } from "@/server/platform/public";

export const dynamic = "force-dynamic";

const journey = [
  { title: "Find your direction.", body: "Choose the exams you’re working towards and a level that fits where you are today.", detail: "Your exams. Your starting point.", icon: "compass" as const },
  { title: "Make practice a habit.", body: "Set your study time. Take a daily timed paper, with the marking rules of your exam.", detail: "A little focus, every day.", icon: "pen" as const },
  { title: "Understand. Then improve.", body: "See your score and topic breakdown. Revisit what you missed, and build on what you know.", detail: "Clear feedback. A clearer next step.", icon: "chart" as const },
];

export default async function HomePage() {
  const [stats, catalogue] = await Promise.all([getPlatformStats(), getPublicCatalogue()]);
  const featured = catalogue.exams.slice(0, 6);

  return (
    <PublicShell>
      <div className="tp-landing">
        <section className="tp-campaign-split grid gap-0 lg:grid-cols-[1fr_1fr]" aria-labelledby="campaign-title">
          <div className="tp-campaign-content flex flex-col justify-center px-[var(--campaign-gutter)] py-12 lg:py-20">
            <span className="tp-kicker text-brand">YOUR AMBITION BELONGS HERE</span>
            <h1 id="campaign-title" className="my-6 text-[clamp(42px,4.9vw,82px)] font-semibold leading-[1.07] tracking-[-.035em]">A big future.<br/>A little closer.<br/><span className="text-brand">Every day.</span></h1>
            <p className="max-w-[450px] text-[15px] leading-[1.8] text-muted">For your first attempt. Your fresh start. Your next chapter. Turn the exam you dream of clearing into a plan you can follow.</p>
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-5"><Link className="tp-btn tp-btn-lg" href="/register">Start your preparation <Icon name="arrow-right" size={18}/></Link><Link className="tp-text-link" href="/exams">Find your exam <Icon name="arrow-right" size={17}/></Link></div>
            <span className="mt-6 flex items-center gap-2 text-xs text-muted"><Icon name="check" size={15} className="text-brand"/>Free to begin. Built around your pace.</span>
          </div>
          <figure className="tp-campaign-photo relative m-0 min-w-0 overflow-hidden">
            <div className="tp-campaign-photo-frame relative aspect-[16/9] w-full lg:aspect-auto lg:h-full lg:min-h-[540px]">
              <Image src="/brand/study-original.webp" alt="Learners preparing with books and notes in a sunlit library" fill unoptimized loading="eager" fetchPriority="high" className="object-cover object-[78%_center]"/>
            </div>
            <figcaption className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 bg-[#241219e6] px-6 py-4 text-xs text-[#fff5f7] lg:px-8"><span>Different journeys. Shared determination.</span><span className="hidden sm:inline">PSC · NDA · AND BEYOND</span></figcaption>
          </figure>
        </section>

        <section className="tp-live-numbers grid grid-cols-2 items-center gap-x-6 gap-y-7 px-[var(--campaign-gutter)] py-10 sm:grid-cols-4 xl:grid-cols-[1.2fr_repeat(4,1fr)]" aria-label="Inside TopRank AI">
          <div className="tp-live-intro hidden xl:block [&>p]:mt-2"><span className="tp-kicker">ROOM TO GROW</span><p>One platform.<br /><strong>So many possibilities.</strong></p></div>
          {[[stats.exams, "Exam pathways"], [stats.topics.toLocaleString("en-IN"), "Syllabus topics"], [stats.questions.toLocaleString("en-IN"), "Reviewed questions"], [stats.categories, "Exam categories"]].map(([value, label]) => <div className="tp-live-number [&>span]:mt-2 [&>span]:block" key={label}><strong>{value}<span>↗</span></strong><span>{label}</span></div>)}
        </section>

        <section id="your-direction" className="tp-direction" aria-labelledby="direction-title">
          <div className="tp-wide-heading grid gap-7 px-[var(--campaign-gutter)] pt-20 pb-12 md:grid-cols-[1.2fr_1fr] md:items-end md:gap-16 lg:pt-24 lg:pb-16 [&_h2]:mt-5 md:[&>p]:justify-self-end md:[&>div:last-child]:justify-self-end" data-reveal><div><span className="tp-kicker">DIFFERENT DREAMS. THE SAME DETERMINATION.</span><h2 id="direction-title">Where do you<br />want to <em>go?</em></h2></div><p>A career in public service. A life in uniform. Whatever calls you forward, give your ambition a place to begin.</p></div>
          <div className="tp-ambitions grid gap-0 md:grid-cols-2">
            <article className="tp-ambition tp-ambition-psc flex flex-col gap-8 px-[var(--campaign-gutter)] pt-9 pb-7 lg:pt-11">
              <div className="tp-ambition-top flex items-center justify-between gap-3"><span>01 / PUBLIC SERVICE</span><Icon name="landmark" size={28} /></div>
              <div className="tp-ambition-body flex-1 [&_h3]:mt-6 [&_p]:mt-5"><span className="tp-ambition-acronym" aria-hidden="true">PSC</span><div className="tp-ambition-orbit" aria-hidden="true"><Icon name="landmark" size={118} /></div><h3>Be part of<br />something bigger.</h3><p>Bring purpose to your preparation for public service. Build your foundations, sharpen your knowledge, and keep moving forward.</p></div>
              <Link href="/exams?q=PSC" className="tp-ambition-link flex items-center justify-between gap-4 pt-6 mt-3"><span>Explore PSC preparation</span><span className="tp-round-arrow"><Icon name="arrow-right" size={24} /></span></Link>
            </article>
            <article className="tp-ambition tp-ambition-nda flex flex-col gap-8 px-[var(--campaign-gutter)] pt-9 pb-7 lg:pt-11">
              <div className="tp-ambition-top flex items-center justify-between gap-3"><span>02 / DEFENCE & LEADERSHIP</span><Icon name="shield" size={28} /></div>
              <div className="tp-ambition-body flex-1 [&_h3]:mt-6 [&_p]:mt-5"><span className="tp-ambition-acronym" aria-hidden="true">NDA</span><div className="tp-ambition-orbit" aria-hidden="true"><Icon name="shield" size={118} /></div><h3>Aim high.<br />Prepare with purpose.</h3><p>A future in uniform starts with the work you put in today. Find your focus in mathematics, general ability, and consistent practice.</p></div>
              <Link href="/exams?q=NDA" className="tp-ambition-link flex items-center justify-between gap-4 pt-6 mt-3"><span>Explore NDA preparation</span><span className="tp-round-arrow"><Icon name="arrow-right" size={24} /></span></Link>
            </article>
          </div>
        </section>

        <section className="tp-manifesto px-[var(--campaign-gutter)] py-16 text-center lg:py-24 [&>p]:mt-6 [&>div]:mt-8 [&>div]:flex [&>div]:flex-wrap [&>div]:justify-center [&>div]:items-center [&>div]:gap-x-5 [&>div]:gap-y-3" aria-label="Our approach"><span className="tp-kicker">YOUR STARTING POINT DOESN’T DEFINE YOUR FINISH.</span><p>More than another attempt.<br /><span>A chance to move forward.</span></p><div><span>First-time aspirant</span><Icon name="spark" size={22} /><span>Finding your way back</span><Icon name="spark" size={22} /><span>Ready for what’s next</span></div></section>

        <section className="tp-preparation grid gap-12 px-[var(--campaign-gutter)] py-20 md:grid-cols-[1fr_1.1fr] md:gap-16 lg:py-28 lg:gap-24" aria-labelledby="preparation-title">
          <div className="tp-preparation-intro [&_h2]:mt-6 [&>p]:mt-7 [&>.tp-text-link]:mt-7" data-reveal><span className="tp-kicker">FROM “WHERE DO I START?” TO “I’VE GOT THIS.”</span><h2 id="preparation-title">Big goals.<br />Clear steps.<br /><em>Your pace.</em></h2><p>You bring the determination. We bring your syllabus, practice and progress into one connected workspace.</p><Link href="/how-it-works" className="tp-text-link">See how TopRank works <Icon name="arrow-right" size={18} /></Link><div className="tp-preparation-seal mt-12 max-md:hidden" aria-hidden="true"><Icon name="target" size={50} /><span>ONE DAY<br />AT A TIME.</span></div></div>
          <div className="tp-journey">{journey.map((step, index) => <article key={step.title} className="tp-journey-step grid grid-cols-[60px_1fr] gap-6 py-8 lg:grid-cols-[90px_1fr] [&_h3]:mt-5 [&_p]:mt-4 [&_.tp-journey-detail]:mt-5 [&_.tp-journey-detail]:block" data-reveal><span className="tp-journey-number">0{index + 1}</span><div><Icon name={step.icon} size={28} /><h3>{step.title}</h3><p>{step.body}</p><span className="tp-journey-detail">{step.detail}</span></div></article>)}</div>
        </section>

        <section className="tp-explore-section pb-20 lg:pb-24" aria-labelledby="explore-title">
          <div className="tp-wide-heading grid gap-7 px-[var(--campaign-gutter)] pt-20 pb-12 md:grid-cols-[1.2fr_1fr] md:items-end md:gap-16 lg:pt-24 lg:pb-16 [&_h2]:mt-5 md:[&>p]:justify-self-end md:[&>div:last-child]:justify-self-end" data-reveal><div><span className="tp-kicker">THERE’S A PATH FOR YOUR AMBITION</span><h2 id="explore-title">Find your<br /><em>next chapter.</em></h2></div><div><p>From engineering and medicine to banking and civil services. Explore the exams and find your starting line.</p><Link href="/exams" className="tp-text-link">View all {stats.exams} exams <Icon name="arrow-right" size={18} /></Link></div></div>
          <div className="tp-exam-directory grid px-[var(--campaign-gutter)] md:grid-cols-2 md:gap-x-12">{featured.map((exam,index) => <Link key={exam.code} href={`/exams/${exam.code.toLowerCase()}`} className="tp-directory-link flex items-center gap-5 py-7 px-2 [&>div]:flex-1 [&_h3]:mt-1"><span className="tp-directory-number">{String(index+1).padStart(2,"0")}</span><div><span>{exam.category}</span><h3>{exam.shortName ?? exam.name}</h3></div><Icon name="arrow-right" size={24} /></Link>)}</div>
        </section>

        <HomeQuestions />

        <section className="tp-begin grid gap-8 px-[var(--campaign-gutter)] pt-16 md:grid-cols-[1.4fr_1fr] md:items-end lg:pt-24 [&_h2]:mt-6 [&_.tp-btn]:mt-7" aria-labelledby="begin-title"><div><span className="tp-kicker">MAKE TODAY YOUR STARTING POINT</span><h2 id="begin-title">Your ambition.<br /><em>Let’s take it further.</em></h2></div><div><p>You don’t need to have it all figured out.<br />You just need to begin.</p><Link className="tp-btn tp-btn-lg tp-btn-paper" href="/register">Let’s get you started <Icon name="arrow-right" size={20} /></Link></div><span className="tp-begin-word" aria-hidden="true">TOPRANK</span></section>
      </div>
    </PublicShell>
  );
}
