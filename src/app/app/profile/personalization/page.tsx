import { redirect } from "next/navigation";
import { requireAuth } from "@/server/auth/session";
import { getSubscription } from "@/server/platform/subscriptions";
import { mockMonthlyActive } from "@/shared/daily-workload";
import { getSetupExams } from "@/server/platform/training-setup";
import { EvaTrainingSetup } from "@/components/platform/app/EvaTrainingSetup";

export const metadata = { title: "Personalize EVA" };

export default async function PersonalizationPage() {
  const user = await requireAuth();
  if (!mockMonthlyActive(await getSubscription(user.id))) redirect("/app/profile");
  return <EvaTrainingSetup {...await getSetupExams(user.id)} firstName={user.name.split(" ")[0]} editingProfile />;
}
