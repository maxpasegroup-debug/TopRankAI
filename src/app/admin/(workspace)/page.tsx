import { Distribution, TrendLine } from "@/components/platform/ReportCharts";
import Link from "next/link";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import {
  dayLabel,
  financeTotals,
  memberSummary,
  money,
  rangeFor,
} from "@/server/admin/reporting";
import { Metric, Period } from "@/components/platform/admin/Reports";
export const metadata = { title: "Admin overview" };

export default async function AdminOverview({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  await requireRole(["PLATFORM_ADMIN"]);
  const { days, from, until } = rangeFor((await searchParams).days);
  const learners = {
    role: { in: ["STUDENT", "CANDIDATE"] as ("STUDENT" | "CANDIDATE")[] },
    status: { not: "DELETED" as const },
  };
  const [members, finance, joined, submitted, registrations, activity] =
    await Promise.all([
      memberSummary(),
      financeTotals(from, until),
      prisma.user.count({
        where: { ...learners, createdAt: { gte: from, lt: until } },
      }),
      prisma.examAttempt.count({
        where: { submittedAt: { gte: from, lt: until } },
      }),
      prisma.user.findMany({
        where: learners,
        orderBy: { createdAt: "desc" },
        take: 6,
        select: { id: true, name: true, email: true, createdAt: true },
      }),
      prisma.$queryRaw<
        { day: string; count: number }[]
      >`SELECT to_char(("submittedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD') AS day,count(*)::int AS count FROM "ExamAttempt" WHERE "submittedAt" >= ${from} AND "submittedAt" < ${until} GROUP BY 1 ORDER BY 1`,
    ]);
  const activityByDay = new Map(activity.map(row => [row.day, row.count]));
  const points = Array.from({ length: days }, (_, i) => {
    const day = new Date(+from + i * 86400000 + 19800000)
      .toISOString()
      .slice(0, 10);
    return { day, value: activityByDay.get(day) ?? 0 };
  });
  const signups = await prisma.$queryRaw<
    { day: string; count: number }[]
  >`SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD') AS day,count(*)::int AS count FROM "User" WHERE role IN ('STUDENT','CANDIDATE') AND status <> 'DELETED' AND "createdAt">=${from} AND "createdAt"<${until} GROUP BY 1`;
  const signupsByDay = new Map(signups.map(row => [row.day, row.count]));
  return (
    <div className="ops">
      <header>
        <div>
          <h1>Platform overview</h1>
          <p>
            {dayLabel(from)} – {dayLabel(new Date(+until - 1))}
          </p>
        </div>
        <Period path="/admin" days={days} />
      </header>
      <div className="ops-metrics">
        <Metric
          label="Total learners"
          value={members.total}
          note={joined + " joined this period"}
        />
        <Metric
          label="Active memberships today"
          value={members.paid}
          note={
            members.byPlan.Standard +
            " Standard · " +
            members.byPlan.Pro +
            " Pro"
          }
        />
        <Metric
          label="Net collections"
          value={money(finance.net)}
          note={finance.charges + " captured payments"}
        />
        <Metric
          label="Papers submitted"
          value={submitted}
          note="In the selected date range"
        />
      </div>
      <div className="ops-columns ops-trends">
        <section className="ops-card">
          <h2>Papers submitted</h2>
          <TrendLine label="Papers" points={points.map(p => ({ label: p.day, value: p.value }))} bars />
        </section>
        <section className="ops-card">
          <h2>New learner accounts</h2>
          <TrendLine label="Registrations" points={points.map(p => ({
            label: p.day, value: signupsByDay.get(p.day) ?? 0,
          }))} />
        </section>
      </div>
      <div className="ops-columns">
        <section className="ops-card">
          <header>
            <h2>Recent learners</h2>
            <Link href="/admin/users">View users →</Link>
          </header>
          {registrations.map((u) => (
            <div key={u.id} className="ops-line">
              <span>
                <b>{u.name}</b>
                <small>{u.email}</small>
              </span>
              <small>{dayLabel(u.createdAt)}</small>
            </div>
          ))}
          {!registrations.length && <p>No learner registrations yet.</p>}
        </section>
        <section className="ops-card">
          <header>
            <h2>Current plans</h2>
            <Link href="/admin/subscriptions">View plans →</Link>
          </header>
          <Distribution unit="learners"
            items={Object.entries({
              ...members.byPlan,
              "No subscription": members.free,
            }).map(([label, value]) => ({ label, value }))}
          />
        </section>
      </div>
    </div>
  );
}
