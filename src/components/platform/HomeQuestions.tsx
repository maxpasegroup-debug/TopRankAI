import Link from "next/link";
import { Icon } from "./Icon";

const faqs: { q: string; a: string }[] = [
  {
    q: "Does the AI calculate my score?",
    a: "No. Marks, negative marking, accuracy, subject and topic breakdowns are calculated deterministically on the server from the stored answer key and the answers you submitted. The AI may explain those numbers in plain language, but it cannot change them.",
  },
  {
    q: "Which AI provider does the platform use?",
    a: "Google Gemini generates feedback wording, study notes and draft questions. It never calculates marks, accuracy or ranks — those always come from the platform’s own scoring code.",
  },
  {
    q: "Where do the syllabus and exam dates come from?",
    a: "There is no single free official API covering every Indian competitive exam syllabus and date. The platform ships a curated syllabus library sourced from publicly published official syllabi, with the official website linked per exam. Dates are only shown when an administrator records a verified event with a source link. Unconfirmed dates are shown as not announced rather than guessed.",
  },
  {
    q: "Can I prepare for more than one exam?",
    a: "Yes. During registration you choose multiple exams grouped by category, and you set a separate preparation level for each: Beginner, Intermediate, Advanced or Extreme. Your primary exam drives the daily paper; you can switch the active exam from the workspace.",
  },
  {
    q: "How is the daily paper selected?",
    a: "Each scheduled sitting is assembled from the reviewed question bank for your exam, using the complete official pattern: the same question count, duration, total marks and marking rules as the real paper. When the bank covers every official section you receive a full mock; otherwise the paper is clearly labelled as a practice set. Opening the same sitting again gives you the same questions.",
  },
  {
    q: "Can I schedule several papers at different times?",
    a: "Yes. Every exam in your plan has its own papers-per-day setting and IST start time on the daily page. The first paper opens at your chosen time; later papers follow after you submit the previous one and a 45-minute break. Your level includes one to four papers a day, Riser raises that to six, and Scholar or Topper raise it to eight.",
  },
  {
    q: "What does each plan include?",
    a: "There are four monthly tiers. Aspirant is free and includes one to four daily papers depending on your level, the learning centre, planner, revision queue, core analytics and a small AI allowance. Riser at ₹99 adds six papers a day, two custom tests a day, advanced analytics, the printable report card and revision sheet, one streak freeze a month and a larger AI allowance. Scholar at ₹299 adds eight papers a day, five custom tests a day, the weekly report card with the previous week beside it, two streak freezes, photo answer checks and more AI. Topper at ₹599 adds ten custom tests a day, four streak freezes, a four-week trend, one month of AI credit rollover and the largest AI allowance. AI never marks a paper: AI feedback is coaching, while every score stays deterministic. Checkout accepts card or UPI details; the card number and CVV are never stored. Renewal is manual — extra time is added after your current expiry.",
  },
  {
    q: "What is the learning centre?",
    a: "The learning centre lists the official units, chapters and topics for your exam. Opening a topic shows the official syllabus passage with its source link, any curated or clearly labelled AI-assisted notes, official external resources and previous/next navigation. You can search topics, save them and mark progress; the planner sends you to the exact topic for revision.",
  },
  {
    q: "What happens if I run out of time?",
    a: "The attempt deadline is stored on the server. An expired paper is submitted automatically with whatever answers were saved, and it is scored exactly like a manual submission. Unanswered questions carry no penalty.",
  },
  {
    q: "How is the readiness score calculated?",
    a: "Readiness is a transparent weighted score: recent attendance, answer accuracy, question volume, syllabus coverage and current streak. Every component is shown with the inputs behind it, so you can see why the number moved.",
  },
  {
    q: "Who can create an account?",
    a: "Self-registration in this build is available to candidates aged 18 and over. Accounts for younger candidates require verified guardian consent, which is not enabled in this build. This is a documented limitation, not a hidden restriction.",
  },
  {
    q: "Can I change my exam or level later?",
    a: "Yes. The workspace includes an exam plan page where you can add or remove exams, change each preparation level and update your daily study time. Your previous attempts and progress remain attached to your account.",
  },
  {
    q: "What data does the platform store?",
    a: "Your profile details, selected exams and levels, attempts and answers, topic progress, revision items, achievements and notifications. AI usage is logged with operation, latency and success so administrators can monitor cost and reliability. See the privacy notice for the full description.",
  },
  {
    q: "Is the platform free?",
    a: "Aspirant is free and includes one to four daily papers depending on your level, plus the learning centre, planner, revision queue and core analytics. Riser, Scholar and Topper are monthly plans that raise the paper limit and add custom tests, reports, streak freezes and a larger AI allowance. A plan is activated from Subscriptions by card or UPI and does not renew automatically.",
  },
  {
    q: "How do I report a wrong question or date?",
    a: "Use the contact page. Administrators can archive a question immediately and record a corrected calendar event with the official source. Every correction is visible through the platform's content review status.",
  },
];

const primaryIndexes = [13, 3, 4, 7, 0, 11];
const mainQuestions = primaryIndexes.map((index) => faqs[index]);
const moreQuestions = faqs.filter((_, index) => !primaryIndexes.includes(index));

function Answer({ item }: { item: { q: string; a: string } }) {
  return <details className="tp-answer"><summary>{item.q}<Icon name="plus" size={19} /></summary><p>{item.a}</p></details>;
}

export function HomeQuestions() {
  return <section id="questions" className="tp-home-questions grid gap-10 px-[var(--campaign-gutter)] py-20 md:grid-cols-[1fr_1.1fr] md:gap-16 lg:py-28 lg:gap-24" aria-labelledby="questions-title">
    <div className="tp-questions-intro [&_h2]:mt-6 [&>p]:mt-6 [&>.tp-text-link]:mt-6"><span className="tp-kicker">A LITTLE CLARITY GOES A LONG WAY</span><h2 id="questions-title">Good questions.<br /><em>Clear answers.</em></h2><p>Getting started should feel simple. Here are a few things you might like to know.</p><Link href="/contact" className="tp-text-link">Talk to us <Icon name="arrow-right" size={18} /></Link></div>
    <div className="tp-answers">{mainQuestions.map(item=><Answer key={item.q} item={item} />)}<details className="tp-more-answers"><summary>More about plans, accounts &amp; your data <Icon name="chevron-down" size={18} /></summary>{moreQuestions.map(item=><Answer key={item.q} item={item} />)}</details></div>
  </section>;
}
