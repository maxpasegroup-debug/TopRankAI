import { PageHeading } from "@/components/platform/PageHeading";
import { EditorialCta } from "@/components/platform/EditorialCta";
import Link from "next/link";
import { Icon, type IconName } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";

export const metadata = {
  title: "How it works",
  description: "The TopRank AI daily preparation loop: exam selection, daily paper, deterministic scoring, syllabus tracking and revision.",
};

const loop: { icon: IconName; title: string; body: string; points: string[] }[] = [
  {
    icon: "layers",
    title: "1 · Choose exams and levels",
    body: "Registration collects your profile, then asks you to choose one or more exams grouped by category.",
    points: [
      "A separate preparation level per exam — Beginner, Intermediate, Advanced or Extreme.",
      "Beginner includes one paper a day, Intermediate two, Advanced three and Extreme four. You can schedule up to eight and choose an IST start time for each exam.",
      "Papers above your level allowance need a monthly plan from Subscriptions. Riser, Scholar and Topper also add custom tests, advanced analytics, report cards, revision sheets, streak freezes and a larger AI allowance.",
      "Each level also sets a daily study target.",
      "You can change exams, levels, start times and study minutes later from your workspace.",
    ],
  },
  {
    icon: "play",
    title: "2 · Sit today's paper",
    body: "A timed paper is assembled deterministically from the reviewed question bank for your exam.",
    points: [
      "Each sitting has a stable selection of questions. Full mocks follow the official paper pattern when the reviewed bank covers its sections. Otherwise, you receive a labelled practice set.",
      "A question palette lets you flag and revisit before submitting.",
      "The timer is enforced on the server; an expired paper is submitted automatically.",
    ],
  },
  {
    icon: "target",
    title: "3 · Deterministic scoring",
    body: "Every mark, penalty and percentage is calculated on the server from the stored answer key.",
    points: [
      "Correct answers earn the question's positive marks; incorrect answers apply negative marking.",
      "Accuracy is correct ÷ attempted — unanswered questions never inflate it.",
      "The AI never calculates an objective score. It only interprets numbers that already exist.",
    ],
  },
  {
    icon: "book",
    title: "4 · Study and revise",
    body: "Each wrong answer enters the revision queue with a due date based on your performance.",
    points: [
      "Every wrong answer enters the revision queue, and paid plans can also print a sheet of the last 30 days of mistakes with the exam's published formulas.",
      "Topic progress is tracked as not started, learning, completed or needs revision.",
      "Choose Revise topic in the planner to open the exact syllabus topic behind a mistake — not the old exam result.",
      "The learning centre holds every official unit, chapter and topic, with the official source passage, your saved topics and AI-assisted notes where available.",
      "Your daily study target is minutes spent studying or revising syllabus topics. Sitting a paper is tracked separately.",
    ],
  },
];

export default function HowItWorksPage() {
  return <PublicShell className="tp-how-page">
    <PageHeading eyebrow="THE TOPRANK WAY" title="A big goal." accent="A clear next step." description="Choose your direction, build your practice rhythm and learn from each result. Here’s how your preparation comes together."/>
    <nav aria-label="Preparation steps" className="tp-process-nav grid grid-cols-2 gap-0 px-[var(--page-gutter)] md:grid-cols-4">{["Choose your path","Practise daily","See your progress","Learn & revise"].map((label,index)=><a key={label} href={`#step-${index+1}`} className="flex items-center gap-3 border-t border-line py-6 text-sm font-semibold"><span className="text-brand">0{index+1}</span>{label}<Icon name="arrow-right" size={16}/></a>)}</nav>
    <section className="px-[var(--page-gutter)] pb-14 lg:pb-20">{loop.map((item,index)=><article key={item.title} id={`step-${index+1}`} className="tp-process-step grid gap-6 border-t border-line py-10 md:grid-cols-[100px_.8fr_1.2fr] md:gap-10 lg:py-14">
      <span className="text-6xl font-medium tracking-[-.05em] text-brand">0{index+1}</span>
      <div><Icon name={item.icon} size={30}/><h2 className="mt-5 text-3xl font-semibold leading-tight tracking-[-.03em]">{["Choose your direction.","Make practice a habit.","Understand your result.","Come back stronger."][index]}</h2></div>
      <div><p className="text-[15px] leading-relaxed text-muted">{item.body}</p><ul className="mt-6 space-y-4">{item.points.map(point=><li key={point} className="flex items-start gap-3 text-sm leading-relaxed text-muted"><Icon name="check" size={17} className="mt-1 shrink-0 text-brand"/><span>{point}</span></li>)}</ul></div>
    </article>)}</section>
    <section className="tp-learning-promise grid gap-10 px-[var(--page-gutter)] py-12 md:grid-cols-2 lg:py-16"><div><span className="tp-kicker text-brand">SUPPORT FOR YOUR STUDY</span><h2 className="mt-4 text-3xl font-semibold tracking-[-.03em]">Helpful feedback.<br/>Scores you can trust.</h2><p className="mt-5 max-w-[520px] text-sm leading-relaxed text-muted">AI can help explain your results, suggest a study plan and support study notes. Your marks and accuracy are calculated from the answer key. AI never decides your score.</p></div><div><span className="tp-kicker text-brand">KNOW YOUR SOURCES</span><h2 className="mt-4 text-3xl font-semibold tracking-[-.03em]">Your syllabus.<br/>Linked to the source.</h2><p className="mt-5 max-w-[520px] text-sm leading-relaxed text-muted">Explore official syllabus passages, reviewed topics and linked resources. Exam dates appear when a sourced event is recorded; unconfirmed dates remain clearly marked.</p><Link className="tp-text-link mt-6" href="/exams">Explore exam pathways <Icon name="arrow-right" size={18}/></Link></div></section>
    <EditorialCta title="Find your rhythm. Make today count."/>
  </PublicShell>;
}
