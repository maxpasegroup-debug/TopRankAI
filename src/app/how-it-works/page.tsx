import { ChapterNav } from "@/components/platform/ChapterNav";
import { PreparationDemo } from "@/components/platform/PreparationDemo";
import { EditorialCta } from "@/components/platform/EditorialCta";
import Link from "next/link";
import { Icon, type IconName } from "@/components/platform/Icon";
import { PublicShell } from "@/components/platform/PublicShell";

export const metadata = {
  title: "How it works",
  description: "Choose your exam, schedule a practice paper, check your answers and plan your next study session with EVA.",
};

const loop: { icon: IconName; title: string; body: string; points: string[] }[] = [
  {
    icon: "layers", title: "1 · Set your goal",
    body: "Choose your exam and target date in Dream Book.",
    points: [
      "Pick a difficulty and a time for your first paper. Times are shown in IST.",
      "If you practise more than once a day, choose how much time to leave between papers.",
      "You can change your schedule in Training Arena.",
    ],
  },
  {
    icon: "play", title: "2 · Prepare your paper",
    body: "Open Training Arena five minutes before your scheduled time. Check the credit cost and select Prepare exam.",
    points: [
      "We’ll let you know when your paper is ready.",
      "Review the time limit and marking rules before you start.",
      "You can leave and return to your paper. The clock keeps running and your answers are submitted when time runs out.",
    ],
  },
  {
    icon: "chart", title: "3 · Understand your score",
    body: "See what you got right, which questions you missed and where you lost marks.",
    points: [
      "Check the correct answer and explanation for each question.",
      "Your first paper gives you a starting point. Use My Evolution to compare scores and pace as you practise.",
    ],
  },
  {
    icon: "book", title: "4 · Focus your revision",
    body: "Choose Generate notes beside a question to save EVA’s explanation in Notes.",
    points: [
      "Ask EVA about any step you find difficult.",
      "Redo a paper for free for three days. Your original score and progress stay the same.",
    ],
  },
];

export default async function HowItWorksPage({ searchParams }: { searchParams: Promise<{ family?: string }> }) {
  const { family } = await searchParams;
  return <PublicShell className="tp-how-page">
    <section className="method-cover method-lab">
      <div><span className="tp-section-label">How TopRank works</span><h1>Plan. Study.<br/><em>Practise. Improve.</em></h1>
        <p>Choose an exam, try a question and see how a result becomes your next revision topic.</p>
        <div className="cover-actions"><a href="#walkthrough" className="tp-btn">Try the walkthrough <Icon name="play" size={16}/></a><Link className="tp-text-link" href="/register">Create a study plan <Icon name="arrow-right" size={16}/></Link></div>
      </div>
      <PreparationDemo key={family} initialFamily={family}/>
    </section>
    <ChapterNav label="Preparation walkthrough sections" chapters={[{id:"walkthrough",label:"Try a question"},{id:"practice-rules",label:"Paper & scoring rules"},{id:"study-support",label:"Study support"}]}/>

    <section id="practice-rules" className="tp-method-details"><div><span className="tp-section-label">THE DETAILS, WHEN YOU NEED THEM</span><h2>Good preparation.<br/><em>Clear rules.</em></h2><p>Understand what’s included, how papers work and how your progress is recorded.</p></div><div className="tp-method-accordions">{loop.map(item=><details key={item.title}><summary><Icon name={item.icon} size={21}/><span>{item.title}</span><Icon name="plus" size={18}/></summary><div><p>{item.body}</p><ul>{item.points.map(point=><li key={point}>{point}</li>)}</ul></div></details>)}</div></section>
    <section id="study-support" className="tp-learning-promise grid gap-10 px-[var(--page-gutter)] py-12 md:grid-cols-2 lg:py-16"><div><span className="tp-kicker text-brand">SUPPORT FOR YOUR STUDY</span><h2 className="mt-4 text-3xl font-semibold tracking-[-.03em]">Helpful feedback.<br/>Scores you can trust.</h2><p className="mt-5 max-w-[520px] text-sm leading-relaxed text-muted">EVA can explain your results, help plan your week and write study notes. Your score follows the paper’s marking rules and answer key.</p><Link className="tp-text-link mt-6" href="/#eva-preview">Try the EVA guidance preview <Icon name="arrow-right" size={17}/></Link></div><div><span className="tp-kicker text-brand">KNOW YOUR SOURCES</span><h2 className="mt-4 text-3xl font-semibold tracking-[-.03em]">Your syllabus.<br/>Linked to the source.</h2><p className="mt-5 max-w-[520px] text-sm leading-relaxed text-muted">Find your exam authority’s official syllabus website in Notes. Check the exam authority’s latest notice before planning around a date.</p><Link className="tp-text-link mt-6" href="/exams">Explore exam pathways <Icon name="arrow-right" size={18}/></Link></div></section>
    <EditorialCta title="Find your rhythm. Make today count."/>
  </PublicShell>;
}
