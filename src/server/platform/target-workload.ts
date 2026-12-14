import type { Prisma } from "@/generated/prisma/client";
import type { DailyLevel } from "@/shared/daily-workload";

export async function targetWorkload(tx: Prisma.TransactionClient, userId: string, examId: string, level: DailyLevel) {
  const prior = await tx.candidateExamTarget.findFirst({
    where: { userId, examId }, orderBy: [{ active: "desc" }, { createdAt: "asc" }, { id: "asc" }],
    select: { dailyPaperCount: true },
  });
  return { preparationLevel: level, dailyPaperCount: prior?.dailyPaperCount ?? null };
}
