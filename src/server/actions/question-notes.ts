"use server";
import { evaRevision } from "@/server/ai/eva-policy";
import { checkFunding } from "@/server/ai/eva-spend";
import { insufficientCredits } from "@/shared/activity-prices";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/server/db";
import { generateStudyNotes } from "@/server/ai/tasks";
import { canonicalExamCode } from "@/shared/exam-directory";
import { paperExplanationGuidance } from "@/server/platform/exam-day";
import { noteText, questionForNote } from "@/server/platform/question-notes";
import { requireStudyUser } from "@/server/platform/study-access";
import { balance, chargeActivity, lockAccount } from "@/server/platform/training-wallet";
import { rewardsWallet } from "@/server/platform/studio-rewards";
import { activityPrices } from "@/shared/activity-prices";

const request = z.object({
  confirmation:z.uuid().optional(),
  source: z.string().min(1).max(180), questionId: z.string().min(1).max(180),
  previous: z.object({ id: z.uuid(), version: z.number().int().positive() }).optional(),
});
export async function writeQuestionNote(input: z.infer<typeof request>) {
  const user = await requireStudyUser();
  const parsed = request.safeParse(input);
  if (!parsed.success) return { error: "Open a question from your submitted exam." };
  const { source, questionId, previous, confirmation } = parsed.data;
  if(evaRevision() && !confirmation) return {error:"Please confirm the one-credit note."};
  const requestKey="note/1/"+confirmation;
  const where = { userId_source_questionId: { userId: user.id, source, questionId } };
  const existing = await prisma.learnerExamNote.findUnique({ where });
  if (existing && !previous) return { id: existing.id };
  if (previous && (existing?.id !== previous.id || existing.version !== previous.version))
    return { error: "This note changed. Reopen it to see the latest version." };
  const q = await questionForNote(user.id, source, questionId);
  if (!q) return { error: "This question is unavailable in your submitted exams." };
  const [sub, earned] = await Promise.all([prisma.subscription.findUnique({ where: { userId: user.id } }), rewardsWallet(user.id)]);
  const wallet = balance(sub);
  if (wallet.monthly + wallet.extra + earned.available < activityPrices.note)
    return { error: insufficientCredits(0,1,wallet.current) };
  const figure = q.attemptId ? await prisma.questionFigure.findUnique({where:{questionId:parsed.data.questionId},select:{png:true}}) : null;
  if(figure && evaRevision()) return {error:"EVA currently creates notes for text questions only. No credit was spent."};
  const teaching = q.examCode ? await paperExplanationGuidance(user.id,canonicalExamCode(q.examCode)) : undefined;
  const generated = await generateStudyNotes({
    requestKey,
    image:figure ? Buffer.from(figure.png).toString('base64') : undefined,
    userId: user.id, examId: q.attemptId ? q.examId : undefined, examName: q.examName, subjectName: q.topic, topicTitle: q.topic,
    topicDescription: "Explain the concept tested in this question and how to solve it. Use the supplied marking evidence. Address any recorded mistake." + (teaching ? " " + teaching : ""),
    questionContext: JSON.stringify({ question: q.stem, ...q.evidence }),
  });
  if (!generated.ok) return { error: "EVA couldn’t generate these notes. No credit was spent. Please try again." };
  const content = noteText(generated.data);
  const result = await prisma.$transaction(async tx => {
    await lockAccount(tx, user.id);
    const current = await tx.learnerExamNote.findUnique({ where });
    if (!previous && current) return { id: current.id };
    if (previous && (current?.id !== previous.id || current.version !== previous.version))
      return { error: "This note changed while EVA was writing. Open the latest version." };
    if(evaRevision()) await checkFunding(tx,user.id,requestKey,1);
    const { evidence: _evidence, ...details } = q;
    const topic = generated.data.title || q.topic;
    const saved = current
      ? await tx.learnerExamNote.update({ where: { id: current.id }, data: { content, topic, version: { increment: 1 } } })
      : await tx.learnerExamNote.create({ data: { id: randomUUID(), userId: user.id, source, questionId, ...details, topic, content } });
    await chargeActivity(tx, user.id, "note/" + saved.id + "/" + saved.version, activityPrices.note);
    return { id: saved.id };
  });
  revalidatePath("/app", "layout");
  return result;
}

export async function deleteQuestionNote(id: string) {
  const user = await requireStudyUser();
  if (!z.uuid().safeParse(id).success) return { error: "Choose a saved note." };
  await prisma.$transaction(async tx => {
    await lockAccount(tx, user.id);
    await tx.learnerExamNote.deleteMany({ where: { id, userId: user.id } });
  });
  revalidatePath("/app", "layout");
  return { ok: true };
}
