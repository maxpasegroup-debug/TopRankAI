import { redirect } from "next/navigation";
import { DailyPlayer } from "@/components/platform/app/DailyPlayer";
import { requireAuth } from "@/server/auth/session";
import { openReplay } from "@/server/platform/replay";

export const metadata = { title: "Free practice" };

export default async function ReplayPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth();
  const { id } = await params;
  const data = await openReplay(user.id, id);
  if (!data) redirect("/app/training?view=redo");
  const { paper, durationMinutes, totalMarks, expiresAt } = data;
  return <DailyPlayer key={id} dailyExamId={id} attemptId="" initialDraft={[]} initialIndex={0}
    initialRevision={0} paper={paper} remainingSeconds={durationMinutes * 60}
    durationMinutes={durationMinutes} totalMarks={totalMarks} practice={{ expiresAt, objectiveOnly:data.objectiveOnly }} />;
}
