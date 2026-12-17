import { ExamDayConversation } from "@/components/platform/app/ExamDayConversation";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { examDayPrompt } from "@/server/platform/exam-day";
import "@/styles/plan-offers.css";
import "@/styles/learning-journey.css";
import { LoginBonus } from "@/components/platform/app/LoginBonus";
import { dismissWorkspaceTour } from "@/server/actions/welcome-plans";
import "@/styles/student-studio.css";
import "@/styles/workspace-finish.css";
import "@/styles/arcade.css";
import { prisma } from "@/server/db";
import { balance } from "@/server/platform/training-wallet";
import { rewardsWallet } from "@/server/platform/studio-rewards";
import { getSubscription } from "@/server/platform/subscriptions";
import { mockMonthlyActive } from "@/shared/daily-workload";
import { planForSubscription } from "@/shared/plans";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/platform/app/AppShell";
import { getUnreadNotificationCount } from "@/server/platform/notifications";
import { requireAuth } from "@/server/auth/session";


export const dynamic = "force-dynamic";

export default async function CandidateLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAuth();
  if (user.role === "PLATFORM_ADMIN") redirect("/admin");
  if (user.role !== "CANDIDATE" && user.role !== "STUDENT") redirect("/account/consent");

  const [subscription,unread,rewards,profile]=await Promise.all([getSubscription(user.id),getUnreadNotificationCount(user.id),rewardsWallet(user.id),prisma.studentProfile.findUnique({ where: { userId: user.id }, select: { welcomeTourPending: true } })]);
  const checkIn = await examDayPrompt(user.id,await getDreamBook(user.id));
  const showBonus = !!subscription?.loginBonusAt && !subscription.bonusSeenAt;
  const tourPending = !showBonus && !checkIn && profile?.welcomeTourPending;
  return (
    <AppShell
      user={{ name: user.name, email: user.email, avatarUrl: user.avatarUrl ?? null }}
      credits={balance(subscription).monthly + balance(subscription).extra + rewards.available}
      unread={unread}
      pro={mockMonthlyActive(subscription)}
      planName={mockMonthlyActive(subscription) ? planForSubscription(subscription).name : null}
      finishWelcomeTourAction={tourPending ? dismissWorkspaceTour : undefined}
    >
      {showBonus && <LoginBonus/>}
      {!showBonus && checkIn && <ExamDayConversation key={checkIn.code+checkIn.date} prompt={checkIn} firstName={user.name.trim().split(/\s+/)[0]}/>}
      {children}
    </AppShell>
  );
}
