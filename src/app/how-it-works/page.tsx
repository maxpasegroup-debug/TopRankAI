import { ChapterNav } from "@/components/platform/ChapterNav";
import { PreparationDemo } from "@/components/platform/PreparationDemo";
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
      "Papers above your level allowance need a monthly plan from Subscriptions. Standard and Pro also add custom tests, advanced analytics, report cards, revision sheets, streak freezes and a larger AI allowance.",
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

export default async function HowItWorksPage({ searchParams }: { searchParams: Promise<{ family?: string }> }) {
  const { family } = await searchParams;
  return <PublicShell className="tp-how-page">
    <header className="method-cover">
      <div><span className="tp-section-label">How TopRank works</span><h1>Plan. Study.<br/><em>Practise. Improve.</em></h1>
        <p>Choose an exam, try a question and see how a result becomes your next revision topic.</p>
        <div className="cover-actions"><a href="#walkthrough" className="tp-btn">Try the walkthrough <Icon name="play" size={16}/></a><Link className="tp-text-link" href="/register">Create a study plan <Icon name="arrow-right" size={16}/></Link></div>
      </div>
      <figure className="method-art"><img data-scroll-art src="/brand/aspirants/study-desk.webp" alt="" width="450" height="320"/><figcaption><Icon name="pen" size={18}/> A sample paper, from first answer to revision</figcaption></figure>
    </header>
    <ChapterNav label="Preparation walkthrough sections" chapters={[{id:"walkthrough",label:"Try a question"},{id:"practice-rules",label:"Paper & scoring rules"},{id:"study-support",label:"Study support"}]}/>
    <div className="tp-method-demo-wrap"><PreparationDemo key={family} initialFamily={family}/></div>
    <section id="practice-rules" className="tp-method-details"><div><span className="tp-section-label">THE DETAILS, WHEN YOU NEED THEM</span><h2>Good preparation.<br/><em>Clear rules.</em></h2><p>Understand what’s included, how papers work and how your progress is recorded.</p></div><div className="tp-method-accordions">{loop.map(item=><details key={item.title}><summary><Icon name={item.icon} size={21}/><span>{item.title}</span><Icon name="plus" size={18}/></summary><div><p>{item.body}</p><ul>{item.points.map(point=><li key={point}>{point}</li>)}</ul></div></details>)}</div></section>
    <section id="study-support" className="tp-learning-promise grid gap-10 px-[var(--page-gutter)] py-12 md:grid-cols-2 lg:py-16"><div><span className="tp-kicker text-brand">SUPPORT FOR YOUR STUDY</span><h2 className="mt-4 text-3xl font-semibold tracking-[-.03em]">Helpful feedback.<br/>Scores you can trust.</h2><p className="mt-5 max-w-[520px] text-sm leading-relaxed text-muted">AI can help explain your results, suggest a study plan and support study notes. Your marks and accuracy are calculated from the answer key. AI never decides your score.</p><Link className="tp-text-link mt-6" href="/#eva-preview">Try the EVA guidance preview <Icon name="arrow-right" size={17}/></Link></div><div><span className="tp-kicker text-brand">KNOW YOUR SOURCES</span><h2 className="mt-4 text-3xl font-semibold tracking-[-.03em]">Your syllabus.<br/>Linked to the source.</h2><p className="mt-5 max-w-[520px] text-sm leading-relaxed text-muted">Explore official syllabus passages, reviewed topics and linked resources. Exam dates appear when a sourced event is recorded; unconfirmed dates remain clearly marked.</p><Link className="tp-text-link mt-6" href="/exams">Explore exam pathways <Icon name="arrow-right" size={18}/></Link></div></section>
    <EditorialCta title="Find your rhythm. Make today count."/>
  </PublicShell>;
}
