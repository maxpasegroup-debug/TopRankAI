import Link from "next/link";
import { IntroMockPlayer } from "@/components/platform/app/IntroMockPlayer";
import { startIntroductoryMock } from "@/server/actions/introductory-mock";
import { requireAuth } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { hasPro } from "@/server/platform/pro";
import { introMinutes, introQuestions } from "@/server/platform/intro-catalog";
import type { IntroQuestion } from "@/server/platform/intro-questions";

export const metadata = { title: "Introductory mock" };

export default async function IntroPage({ searchParams }: { searchParams: Promise<{ choose?: string }> }) {
  const user = await requireAuth();
  const where = { userId: user.id };
  const attempt = await prisma.introductoryMock.findUnique({ where });
  if (!attempt) {
    const [book, query] = await Promise.all([getDreamBook(user.id), searchParams]);
    const exams = book.dreams.filter(d => introQuestions(d.code, d.exam.category).length);
    return <section className="tp-card tp-card-pad tp-stack tp-gap-16">
      <h1>Your introductory mock</h1>
      <p>Try six questions in one of your exams. You have {introMinutes} minutes, and your answers are saved as you go.</p>
      <ul className="intro-rules">
        <li>You can take this mock once for free. The timer starts when you press Start.</li>
        <li>Subscribe to Standard or Pro to see your marks, correct answers and explanations.</li>
        <li>This sample is excluded from My Evolution and evaluations. Study notes are unavailable for this mock.</li>
      </ul>
      {query.choose && <p role="alert">Select an exam from your current Dream Book to start.</p>}
      {exams.length ? <form action={startIntroductoryMock} className="tp-stack tp-gap-16 intro-start">
        <div className="tp-field"><label htmlFor="intro-exam">Exam</label><select id="intro-exam" className="tp-input" name="exam" defaultValue={book.active?.code} required>
          {exams.map(d => <option key={d.code} value={d.code}>{d.exam.shortName || d.exam.name}</option>)}
        </select></div><button className="tp-btn">Start free mock</button>
      </form> : <Link className="tp-btn" href="/app/dream-book?add=1">Choose an exam in Dream Book</Link>}
    </section>;
  }
  const questions = attempt.questions as unknown as IntroQuestion[];
  const remainingMs = attempt.deadline.getTime() - Date.now();
  if (!attempt.submittedAt && remainingMs > 0) {
    return <div className="tp-stack tp-gap-16"><h1>{attempt.examName} introductory mock</h1>
      <IntroMockPlayer key={attempt.revision} remainingMs={remainingMs} initialRevision={attempt.revision}
        initialAnswers={attempt.answers} questions={questions.map(({ text, subject, options }) => ({ text, subject, options }))} />
    </div>;
  }
  if (!attempt.submittedAt) await prisma.introductoryMock.updateMany({ where: { ...where, submittedAt: null }, data: { submittedAt: attempt.deadline } });
  if (!await hasPro(user.id)) {
    return <section className="subscription-panel"><div className="subscription-copy">
      <p className="subscription-tiers">{attempt.examName} · Introductory mock submitted</p><h1>Your result is ready</h1>
      <p className="subscription-benefit">Choose Standard or Pro to see your score, the correct answers and why each one is right. Your result is saved here.</p>
      <div className="subscription-actions"><Link className="tp-btn" href="/app/subscriptions?view=plans">View subscription plans</Link>
        <Link className="subscription-intro" href="/app">Back to My World</Link></div></div></section>;
  }
  const correct = questions.filter((q, i) => q.correct === attempt.answers[i]).length;
  return <div className="tp-stack tp-gap-16"><header className="tp-page-head"><div><h1>{attempt.examName} introductory result</h1>
    <p>{correct} of {questions.length} correct · {attempt.answers.filter(a => a < 0).length} unanswered</p></div></header>
    {questions.map((q, i) => <article className="tp-card tp-card-pad tp-stack tp-gap-8" key={i}>
      <p className="tp-small tp-muted">Question {i + 1} · {q.subject}</p><h2>{q.text}</h2>
      <p>Your answer: {q.options[attempt.answers[i]] ?? "Unanswered"}</p>
      <p><strong>Correct answer: {q.options[q.correct]}</strong></p><p>{q.explanation}</p>
    </article>)}</div>;
}
