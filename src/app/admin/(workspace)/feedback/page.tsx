import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { inboxCategories, feedbackCopy } from "@/shared/learner-feedback";
import { teamFollowUp } from "@/shared/eva-support";
import { FeedbackMessage } from "@/components/platform/admin/FeedbackMessage";
import { Icon } from "@/components/platform/Icon";
import { Pager, pageNumber } from "@/components/platform/admin/Reports";
import "./inbox.css";

export const metadata = { title: "Feedback inbox" };

export default async function FeedbackPage({ searchParams }: {
  searchParams: Promise<{ kind?: string; p?: string }>;
}) {
  await requireRole(["PLATFORM_ADMIN"]);
  const params = await searchParams;
  const kind = inboxCategories.find(value => value === params.kind);
  const where = { category: kind ?? { not: null } };
  const size = 25;
  const count = await prisma.helpRequest.count({ where });
  const page = Math.min(pageNumber(params.p), Math.max(1, Math.ceil(count / size)));
  const rows = await prisma.helpRequest.findMany({
    where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * size, take: size,
    select: { id: true, category: true, createdAt: true, message: true, firstReadAt: true, autoReply: true, response: true,
      user: { select: { name: true, email: true } }, _count: { select: { images: true } } },
  });
  return <section className="ops feedback-inbox">
    <header><div><h1>Feedback inbox</h1><p>Messages from your learners.</p></div></header>
    <div className="inbox-list">
      <div className="inbox-toolbar">
        <nav className="ops-period" aria-label="Filter messages by type">
          <Link href="/admin/feedback" aria-current={!kind ? "page" : undefined}>All messages</Link>
          {inboxCategories.map(value => <Link key={value} href={"/admin/feedback?kind=" + value}
            aria-current={kind === value ? "page" : undefined}>{feedbackCopy[value].label}</Link>)}
        </nav>
        <span>{count} {count === 1 ? "message" : "messages"}</span>
      </div>
      {rows.length ? rows.map(row => row.category && <FeedbackMessage key={row.id} id={row.id} category={row.category}
        sender={row.user?.name ?? "Guest"} email={row.user?.email ?? "Browser conversation"} seen={Boolean(row.firstReadAt)}
        needsReply={row.category === "EVA_SUPPORT" && !row.response && !!row.autoReply?.endsWith(teamFollowUp)}
        sentAt={row.createdAt.toISOString()} imageCount={row._count.images}
        preview={row.message.trim().slice(0, 160) + (row.message.trim().length > 160 ? "…" : "")} />)
        : <div className="inbox-empty"><Icon name="message" size={26} />
          <h2>{kind ? "No messages in this category" : "Your inbox is empty"}</h2>
          <p>{kind ? "Choose All messages to see the rest of the inbox." : "Feedback, bug reports and suggestions will appear here when a learner sends one."}</p></div>}
    </div>
    <Pager page={page} count={count} size={size} href={n => "/admin/feedback?p=" + n + (kind ? "&kind=" + kind : "")} />
  </section>;
}
