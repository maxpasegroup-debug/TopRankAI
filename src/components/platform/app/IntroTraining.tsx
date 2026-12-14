import Link from "next/link";
import { prisma } from "@/server/db";

export async function IntroTraining({ userId, paid }: {userId: string; paid: boolean}) {
  const attempt = await prisma.introductoryMock.findUnique({ where: { userId }, select: { examName: true, deadline: true, submittedAt: true } });
  if (paid && !attempt) return null;
  const done = attempt && (attempt.submittedAt || attempt.deadline.getTime() <= Date.now());
  return <section id="intro-mock" className="tp-card tp-card-pad tp-stack tp-gap-12">
    <h2>{attempt ? attempt.examName + " introductory mock" : "Your free introductory mock"}</h2>
    <p>{done ? "Your mock has been submitted." : attempt ? "Your timer is running. Pick up where you left off." : "Try a short timed paper in an exam from your Dream Book."}</p>
    <div><Link className="tp-btn" href="/app/intro">{done ? "View my result" : attempt ? "Resume my mock" : "Open introductory mock"}</Link></div>
  </section>;
}
