import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { feedbackCategories, feedbackCopy } from "@/shared/learner-feedback";
import { FeedbackMessage } from "@/components/platform/admin/FeedbackMessage";
import { Pager, pageNumber } from "@/components/platform/admin/Reports";

export const metadata = { title: "Learner feedback" };

export default async function FeedbackPage({ searchParams }: {
  searchParams: Promise<{ kind?: string; p?: string }>;
}) {
  await requireRole(["PLATFORM_ADMIN"]);
  const params = await searchParams;
  const kind = feedbackCategories.find(value => value === params.kind);
  const where = { category: kind ?? { not: null } };
  const size = 25;
  const count = await prisma.helpRequest.count({ where });
  const page = Math.min(pageNumber(params.p), Math.max(1, Math.ceil(count / size)));
  const rows = await prisma.helpRequest.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * size, take: size, select: { id: true, category: true, createdAt: true,
      firstReadAt: true, user: { select: { name: true, email: true } } } });
  return <section className="tp-stack tp-gap-20"><header><h1>Learner feedback</h1>
    <p>Feedback, bug reports and suggestions sent from Settings &amp; Help.</p></header>
    <nav className="ops-period" aria-label="Filter feedback">
      <Link href="/admin/feedback" aria-current={!kind ? "page" : undefined}>All</Link>
      {feedbackCategories.map(value => <Link key={value} href={"/admin/feedback?kind=" + value}
        aria-current={kind === value ? "page" : undefined}>{feedbackCopy[value].label}</Link>)}
    </nav>
    {rows.length ? rows.map(row => <article key={row.id} className="tp-card tp-card-pad tp-stack tp-gap-12">
      <span className="tp-section-label">{row.category && feedbackCopy[row.category].label}</span>
      <h2>{row.user.name}</h2><span>{row.user.email}</span>
      <time dateTime={row.createdAt.toISOString()}>{row.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</time>
      <FeedbackMessage id={row.id} seen={Boolean(row.firstReadAt)} />
    </article>) : <p>No messages in this category yet.</p>}
    <Pager page={page} count={count} size={size} href={n => "/admin/feedback?p=" + n + (kind ? "&kind=" + kind : "")} />
  </section>;
}
