import "@/styles/plan-offers.css";
import { WelcomePlans } from "@/components/platform/app/PlanOffer";
import { WorkspaceTour } from "@/components/platform/app/WorkspaceTour";
import { dismissWorkspaceTour } from "@/server/actions/welcome-plans";
import "@/styles/student-studio.css";
import "@/styles/workspace-finish.css";
import "@/styles/arcade.css";
import { prisma } from "@/server/db";
import { getSetupExams } from "@/server/platform/training-setup";
import { EvaTrainingSetup } from "@/components/platform/app/EvaTrainingSetup";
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

  const [subscription,unread,rewards,profile]=await Promise.all([getSubscription(user.id),getUnreadNotificationCount(user.id),rewardsWallet(user.id),prisma.studentProfile.findUnique({ where: { userId: user.id }, select: { trainingSetupCompletedAt: true, welcomePlansPending: true, welcomeTourPending: true } })]);
  const paid = mockMonthlyActive(subscription);
  const tourPending = profile?.welcomeTourPending;
  const setup = paid && !tourPending && !profile?.trainingSetupCompletedAt ? await getSetupExams(user.id) : null;
  return (
    <AppShell
      user={{ name: user.name, email: user.email, avatarUrl: user.avatarUrl ?? null }}
      credits={balance(subscription).monthly + balance(subscription).extra + rewards.available}
      unread={unread}
      pro={mockMonthlyActive(subscription)}
      planName={mockMonthlyActive(subscription) ? planForSubscription(subscription).name : null}
      trainingSetup={setup && <EvaTrainingSetup {...setup} firstName={user.name.trim().split(/\s+/)[0]} />}
    >
      {tourPending ? <WorkspaceTour onFinishAction={dismissWorkspaceTour} /> : !paid && profile?.welcomePlansPending && <WelcomePlans />}
      {children}
    </AppShell>
  );
}
