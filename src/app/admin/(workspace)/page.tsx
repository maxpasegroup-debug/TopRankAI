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
  const points = Array.from({ length: days }, (_, i) => {
    const day = new Date(+from + i * 86400000 + 19800000)
      .toISOString()
      .slice(0, 10);
    return { day, value: activity.find((row) => row.day === day)?.count ?? 0 };
  });
  const signups = await prisma.$queryRaw<
    { day: string; count: number }[]
  >`SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD') AS day,count(*)::int AS count FROM "User" WHERE role IN ('STUDENT','CANDIDATE') AND status <> 'DELETED' AND "createdAt">=${from} AND "createdAt"<${until} GROUP BY 1`;
  const max = Math.max(1, ...points.map((p) => p.value));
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
          label="Learners"
          value={members.total}
          note={joined + " joined this period"}
        />
        <Metric
          label="Active memberships"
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
          note="During this period"
        />
      </div>
      <section className="ops-card">
        <header>
          <h2>Practice activity</h2>
          <span>Daily submissions</span>
        </header>
        {submitted ? (
          <>
            <div
              role="img"
              aria-label={submitted + " submissions over " + days + " days"}
              className="ops-bars"
            >
              {points.map((p) => (
                <i
                  key={p.day}
                  title={p.day + " · " + p.value}
                  style={{ height: Math.max(2, (100 * p.value) / max) + "%" }}
                />
              ))}
            </div>
            <div className="ops-axis">
              <small>{dayLabel(from)}</small>
              <small>{dayLabel(new Date(+until - 1))}</small>
            </div>
          </>
        ) : (
          <p>No papers were submitted in this period.</p>
        )}
      </section>
      <section className="ops-card">
        <h2>Learner registrations</h2>
        <TrendLine
          label="Sign-ups per day"
          points={points.map((p) => ({
            label: p.day.slice(5),
            value: signups.find((s) => s.day === p.day)?.count ?? 0,
          }))}
        />
      </section>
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
            <h2>Memberships</h2>
            <Link href="/admin/subscriptions">View plans →</Link>
          </header>
          <Distribution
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
