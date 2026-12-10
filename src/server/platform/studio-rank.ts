import { createHash } from "node:crypto";
import { prisma } from "@/server/db";
import type { Result, Snapshot } from "@/server/mock/engine";
export async function studioRank(userId: string, examId: string, from: Date) {
  const rows = await prisma.mockAttempt.findMany({
    where: {
      mockExam: { examId },
      status: "SUBMITTED",
      finalizedAt: { gte: from },
    },
    orderBy: [{ finalizedAt: "asc" }, { id: "asc" }],
    select: {
      userId: true,
      mockExamId: true,
      finalizedAt: true,
      snapshot: true,
      result: true,
    },
  });
  const groups = new Map<string, Map<string, number>>();
  const mine = new Map<string, { title: string; date: Date }>();
  for (const row of rows) {
    const snap = row.snapshot as unknown as Snapshot,
      result = row.result as unknown as Result;
    if (
      snap.revealPolicy !== "AFTER_SUBMISSION" ||
      !result?.answered ||
      !Number.isFinite(Number(result.score)) ||
      !row.finalizedAt
    )
      continue;
    const key =
      row.mockExamId +
      ":" +
      createHash("sha256").update(JSON.stringify(snap)).digest("hex");
    const scores = groups.get(key) ?? new Map();
    groups.set(key, scores);
    if (scores.has(row.userId)) continue;
    scores.set(row.userId, Number(result.score));
    if (row.userId === userId)
      mine.set(key, { title: snap.title, date: row.finalizedAt });
  }
  return [...mine.entries()].reverse().map(([key, item]) => {
    const group = groups.get(key)!,
      score = group.get(userId)!;
    return {
      ...item,
      score,
      rank: 1 + [...group.values()].filter((n) => n > score).length,
      participants: group.size,
    };
  });
}
