import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { inboxCategories, feedbackCopy } from "@/shared/learner-feedback";
import { teamFollowUp } from "@/shared/eva-support";
import { InboxList } from "@/components/platform/admin/InboxList";
import { Icon } from "@/components/platform/Icon";
import { Pager, pageNumber } from "@/components/platform/admin/Reports";
import "./inbox.css";

export const metadata = { title: "Feedback inbox" };

export default async function FeedbackPage({ searchParams }: {
  searchParams: Promise<{ kind?: string; p?: string; cleared?: string }>;
}) {
  await requireRole(["PLATFORM_ADMIN"]);
  const params = await searchParams;
  const kind = inboxCategories.find(value => value === params.kind);
  const cleared = params.cleared === "1";
  const through = new Date();
  const where = { category: kind ?? { not: null }, adminClearedAt: cleared ? { not: null } : null, createdAt: { lte: through } };
  const href = (category?: string, archive = cleared, page = 1) => {
    const query = new URLSearchParams();
    if (archive) query.set("cleared", "1");
    if (category) query.set("kind", category);
    if (page > 1) query.set("p", String(page));
    return "/admin/feedback" + (query.size ? "?" + query : "");
  };
  const size = 25;
  const count = await prisma.helpRequest.count({ where });
  const page = Math.min(pageNumber(params.p), Math.max(1, Math.ceil(count / size)));
  const rows = await prisma.helpRequest.findMany({
    where, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: (page - 1) * size, take: size,
    select: { id: true, category: true, createdAt: true, message: true, firstReadAt: true, autoReply: true, response: true,
      user: { select: { name: true, email: true } }, _count: { select: { images: true } } },
  });
  const items = rows.flatMap(row => row.category ? [{
    id:row.id, category:row.category, sender:row.user?.name ?? "Guest",
    email:row.user?.email ?? "Browser conversation", seen:Boolean(row.firstReadAt),
    answered:Boolean(row.response),
    needsReply:row.category === "EVA_SUPPORT" && !row.response && !!row.autoReply?.endsWith(teamFollowUp),
    sentAt:row.createdAt.toISOString(), imageCount:row._count.images,
    preview:row.message.trim().slice(0, 160) + (row.message.trim().length > 160 ? "…" : ""),
  }] : []);
  return <section className="ops feedback-inbox">
    <header>
      <h1>{cleared ? "Cleared messages" : "Feedback inbox"}</h1>
      <Link className="inbox-view" href={href(kind, !cleared)}>
        <Icon name={cleared ? "message" : "trash"} size={16} /> {cleared ? "Back to inbox" : "Cleared"}
      </Link>
    </header>
    <div className="inbox-list">
      <nav className="inbox-toolbar" aria-label="Filter messages by type">
        <Link href={href()} aria-current={!kind ? "page" : undefined}>All messages</Link>
        {inboxCategories.map(value => <Link key={value} href={href(value)}
          aria-current={kind === value ? "page" : undefined}>{value === "EVA_SUPPORT" ? "EVA Support" : feedbackCopy[value].label}</Link>)}
      </nav>
      {items.length ? <InboxList key={href(kind, cleared, page)} items={items} count={count} kind={kind} cleared={cleared} through={through.toISOString()} />
        : <div className="inbox-empty"><Icon name="message" size={26} />
          <h2>{cleared ? "No cleared messages" : kind ? "No messages in this category" : "Your inbox is empty"}</h2>
          {kind && <Link className="inbox-view" href={href()}>View all messages</Link>}</div>}
    </div>
    <Pager page={page} count={count} size={size} href={n => href(kind, cleared, n)} />
  </section>;
}
