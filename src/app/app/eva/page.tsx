import { requireStudyUser } from "@/server/platform/study-access";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { EvaChat } from "@/components/platform/app/EvaChat";
import { GoalPicker } from "@/components/platform/app/StudioLayout";
import { prisma } from "@/server/db";
export const metadata = { title: "Talk to EVA" };
export default async function Page() {
  const user = await requireStudyUser(),
    book = await getDreamBook(user.id),
    dream = book.active;
  const exam = dream?.exam.id ?? "general",
    rows = await prisma.activityCharge.findMany({
      where: {
        userId: user.id,
        examId: exam,
        prompt: { not: null },
        reply: { not: null },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: { operation: true, prompt: true, reply: true },
    });
  return (
    <section className="studio-panel eva-chat-page">
      <header>
        <h1>Talk to EVA</h1>
        <p>{dream?.exam.name || "Your preparation"} · 1 credit per reply</p>
        <GoalPicker book={book} />
      </header>
      <EvaChat
        key={exam}
        examId={exam}
        initial={rows
          .reverse()
          .map((r) => ({
            id: r.operation,
            prompt: r.prompt!,
            reply: r.reply!,
          }))}
      />
    </section>
  );
}
