import Link from "next/link";
import { Icon } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";
import { PageHeading } from "@/components/platform/PageHeading";
import { EditorialCta } from "@/components/platform/EditorialCta";
import { getPlatformStats } from "@/server/platform/public";
export const dynamic = "force-dynamic";
export const metadata = {title:"About",description:"A preparation platform built around clear goals, focused practice and honest progress."};
const principles = [
 ["Your effort, made visible.","See your marks, accuracy and topic progress from the work you actually complete."],
 ["Good questions come first.","Practice papers draw from a reviewed question bank, with explanations to help you understand your answers."],
 ["A plan that belongs to you.","Choose your exams, your level and your study time. Adjust the plan as your preparation grows."],
 ["Clarity you can trust.","Exam information links to official sources. Confirmed dates and recorded progress are clearly distinguished from what is still unknown."]
];
export default async function AboutPage(){
 const stats=await getPlatformStats();
 return <PublicShell className="tp-about-page">
  <PageHeading eyebrow="ABOUT TOPRANK AI" title="Big ambitions." accent="Everyday progress." description="Preparation is a personal journey. We’re here to bring a little more direction to the work you put in, one day at a time."/>
  <section className="tp-about-statement grid gap-10 px-[var(--page-gutter)] py-12 md:grid-cols-2 md:items-center lg:py-20">
   <div><span className="tp-kicker">WHY WE’RE HERE</span><h2 className="mt-6 text-[clamp(34px,4vw,60px)] font-semibold leading-[1.1] tracking-[-.04em]">For the person<br/>who keeps<br/><span>showing up.</span></h2></div>
   <div className="max-w-[520px] space-y-5 text-[15px] leading-[1.9]"><p>Your first attempt or your next one. A new direction or a long-held goal. Meaningful preparation begins with knowing what to do today.</p><p>TopRank brings your exam syllabus, timed practice, revision and progress into one place. Take a paper. Understand the result. Return to the topics that need your attention.</p><p>Build a routine that works around your life, with a preparation level and daily schedule you can change as you go.</p><Link className="tp-text-link" href="/how-it-works">See the preparation journey <Icon name="arrow-right" size={18}/></Link></div>
  </section>
  <section className="tp-public-stat-strip grid grid-cols-2 gap-8 px-[var(--page-gutter)] py-10 md:grid-cols-4">{[[stats.exams,"Exam pathways"],[stats.topics.toLocaleString("en-IN"),"Syllabus topics"],[stats.questions.toLocaleString("en-IN"),"Reviewed questions"],[stats.achievements,"Achievements"]].map(([value,label])=><div key={label}><strong className="block text-[clamp(32px,4vw,54px)] font-semibold tracking-[-.04em]">{value}</strong><span className="mt-2 block text-xs text-muted">{label}</span></div>)}</section>
  <section className="grid gap-10 px-[var(--page-gutter)] py-14 lg:grid-cols-[.8fr_1.2fr] lg:gap-20 lg:py-20"><div><span className="tp-kicker text-brand">WHAT WE BELIEVE</span><h2 className="mt-5 text-[clamp(32px,3.4vw,50px)] font-semibold leading-tight tracking-[-.035em]">A clear path.<br/>An honest measure.</h2></div><div>{principles.map(([title,body],index)=><article key={title} className="grid grid-cols-[38px_1fr] gap-5 border-t border-line py-7"><span className="text-sm text-brand">0{index+1}</span><div><h3 className="text-xl font-semibold tracking-[-.02em]">{title}</h3><p className="mt-3 text-sm leading-relaxed text-muted">{body}</p></div></article>)}</div></section>
  <EditorialCta/>
 </PublicShell>;
}