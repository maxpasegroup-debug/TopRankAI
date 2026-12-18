import { getProSubscription } from "@/server/platform/pro";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { requireStudyUser } from "@/server/platform/study-access";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { GoalPicker } from "@/components/platform/app/StudioLayout";
import { prisma } from "@/server/db";
import { z } from "zod";
import { fairUse } from "@/server/ai/eva-spend";
import { EvaWorkspace } from "@/components/platform/app/EvaWorkspace";
import "./workspace.css";
export const metadata = { title: "Talk to EVA" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ chat?: string; history?: string; messages?: string }>;
}) {
  const user = await requireStudyUser();
  const [book, membership] = await Promise.all([getDreamBook(user.id),getProSubscription(user.id)]);
  const apex=membership?.plan==="PRO_MONTHLY";
  const params = await searchParams;
  // A note owns its conversation, even when the learner changes their current dream.
  const requestedChat = z.uuid().safeParse(params.chat);
  const noteForThread = (id: string) => prisma.learnerExamNote.findFirst({
    where: { id, userId: user.id }, select: { id: true, topic: true, examId: true, examName: true },
  });
  const requestedNote = requestedChat.success ? await noteForThread(requestedChat.data) : null;
  const exam = requestedNote?.examId ?? book.active?.exam.id ?? "general";
  const allowance=membership?await fairUse(user.id):null;
  const historyPage = Math.max(
    1,
    Math.min(10000, Number.parseInt(params.history || "1") || 1),
  );
  const limit = Math.max(
    40,
    Math.min(4000, Number.parseInt(params.messages || "40") || 40),
  );
  const threads = await prisma.$queryRaw<{ id: string; title: string }[]>`
    SELECT COALESCE("threadId",'history') AS id, (array_agg(prompt ORDER BY "createdAt",operation))[1] AS title
    FROM "ActivityCharge" WHERE "userId"=${user.id} AND "examId"=${exam} AND reply IS NOT NULL AND prompt IS NOT NULL
    GROUP BY "threadId" ORDER BY max("createdAt") DESC, COALESCE("threadId",'history') LIMIT 21 OFFSET ${(historyPage - 1) * 20}`;
  const fresh = randomUUID();
  const active =
    params.chat === "history" || z.uuid().safeParse(params.chat).success
      ? params.chat!
      : (threads[0]?.id ?? fresh);
  const note = requestedNote || (!params.chat && z.uuid().safeParse(active).success ? await noteForThread(active) : null);
  const rows = await prisma.activityCharge.findMany({
    where: {
      userId: user.id,
      examId: exam,
      threadId: active === "history" ? null : active,
      prompt: { not: null },
      reply: { not: null },
    },
    orderBy: [{ createdAt: "desc" }, { operation: "desc" }],
    take: limit + 1,
    select: { operation: true, prompt: true, reply: true },
  });
  const href = (id: string, p = historyPage) =>
    "/app/eva?chat=" + encodeURIComponent(id) + "&history=" + p;
  return (
    <section className="eva-desk eva-chat-page eva-room">
      <header className="eva-chat-header">
        <div>
          <h1>Talk to EVA</h1>
          <p>Your personal AI training companion.</p>
        </div>
        <div className="eva-selection">{<strong>{apex?"EVA Apex":membership?"EVA Focus":"EVA · Free"}</strong>}
        {note ? <Link className="tp-btn tp-btn-soft tp-btn-sm" href={"/app/notes?note=" + note.id}>{note.examName+" · "}{note.topic}</Link> : <GoalPicker book={book} />}</div>
      </header>
      <div className="eva-chat-tools">
        <Link className="tp-btn" href={href(fresh, 1)}>
          ＋ New chat
        </Link>
        <details key={active + historyPage} className="eva-history">
          <summary>Chat history</summary>
          <div className="eva-history-menu">
          <nav aria-label="Chat history">
            {threads.slice(0, 20).map((t) => (
              <Link
                key={t.id}
                aria-current={t.id === active ? "page" : undefined}
                href={href(t.id)}
              >
                {t.title}
              </Link>
            ))}
          </nav>
          {!threads.length && <p>Your conversations will appear here.</p>}
          {historyPage > 1 && (
            <Link href={href(active, historyPage - 1)}>Newer chats</Link>
          )}
          {threads.length > 20 && (
            <Link href={href(active, historyPage + 1)}>Older chats</Link>
          )}
          </div>
        </details>
      </div>
        {rows.length > limit && limit < 4000 && (
          <Link href={href(active) + "&messages=" + (limit + 40)}>
            Load earlier messages
          </Link>
        )}
        <EvaWorkspace apex={apex} trainingOffers key={exam+"/"+active+"/"+limit} examId={exam} threadId={active}
          name={user.name?.trim().split(/\s+/)[0]||"there"} member={!!allowance} allowance={allowance}
          initial={rows.slice(0,limit).reverse().map(r=>({id:r.operation,prompt:r.prompt!,reply:r.reply!}))}/>
    </section>
  );
}
