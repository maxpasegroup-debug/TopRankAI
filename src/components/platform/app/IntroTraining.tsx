import { IntroWorkspace } from "./IntroWorkspace";
import { prisma } from "@/server/db";
import type { Book } from "./StudioLayout";
export async function IntroTraining({
  book,
  userId,
  prompt,
}: {
  book: Book;
  userId: string;
  prompt?: string;
}) {
  const [attempt, count] = await Promise.all([
    prisma.examAttempt.findFirst({
      where: { userId },
      orderBy: { startedAt: "desc" },
      select: {
        dailyExamId: true,
        status: true,
        dailyExam: { select: { title: true } },
      },
    }),
    prisma.mockAttempt.count({ where: { userId } }),
  ]);
  const exams = book.dreams
    .filter((d) => d.target)
    .map((d) => ({ code: d.exam.code, name: d.exam.shortName || d.exam.name }));
  return (
    <IntroWorkspace
      exams={exams}
      selected={exams.find((e) => e.code === book.active?.exam.code)?.code}
      prompt={prompt}
      used={Boolean(attempt || count)}
      attempt={
        attempt
          ? {
              dailyExamId: attempt.dailyExamId,
              status: attempt.status,
              title: attempt.dailyExam.title,
            }
          : null
      }
    />
  );
}
