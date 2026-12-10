import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { memberSummary, dayLabel } from "@/server/admin/reporting";
import { Metric, Pager, pageNumber } from "@/components/platform/admin/Reports";
import { planForCode } from "@/shared/plans";
import Link from "next/link";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ plan?: string; p?: string }>;
}) {
  await requireRole(["PLATFORM_ADMIN"]);
  const params = await searchParams,
    filter = ["STANDARD_MONTHLY", "PRO_MONTHLY"].includes(params.plan ?? "")
      ? params.plan
      : undefined,
    page = pageNumber(params.p);
  const where = {
    status: "ACTIVE" as const,
    endsAt: { gt: new Date() },
    plan: filter ?? { not: "FREE" },
    user: {
      status: { not: "DELETED" as const },
      role: { in: ["STUDENT", "CANDIDATE"] as ("CANDIDATE" | "STUDENT")[] },
    },
  };
  const [summary, total, rows] = await Promise.all([
    memberSummary(),
    prisma.subscription.count({ where }),
    prisma.subscription.findMany({
      where,
      skip: (page - 1) * 30,
      take: 30,
      orderBy: [{ startsAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        plan: true,
        startsAt: true,
        endsAt: true,
        features: true,
        user: { select: { email: true, name: true } },
      },
    }),
  ]);
  return (
    <div className="ops">
      <header>
        <div>
          <h1>Subscriptions</h1>
          <p>Current learner memberships and access dates.</p>
        </div>
      </header>
      <div className="ops-metrics">
        <Metric label="Active memberships" value={summary.paid} />
        <Metric label="Standard" value={summary.byPlan.Standard} />
        <Metric label="Pro" value={summary.byPlan.Pro} />
        <Metric label="Complimentary access" value={summary.complimentary} />
      </div>
      <section className="ops-card">
        <header>
          <h2>Subscribers</h2>
          <nav className="ops-period" aria-label="Filter plan">
            {[
              ["", "All"],
              ["STANDARD_MONTHLY", "Standard"],
              ["PRO_MONTHLY", "Pro"],
            ].map(([id, label]) => (
              <Link
                key={id}
                aria-current={(filter ?? "") === id ? "page" : undefined}
                href={"/admin/subscriptions?plan=" + id}
              >
                {label}
              </Link>
            ))}
          </nav>
        </header>
        {rows.length ? (
          <div className="ops-table">
            <table>
              <thead>
                <tr>
                  {["Learner", "Plan", "Starts", "Access through"].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <b>{s.user.name}</b>
                      <small>{s.user.email}</small>
                    </td>
                    <td>
                      {planForCode(s.plan).name}
                      {s.features &&
                      typeof s.features === "object" &&
                      !Array.isArray(s.features) &&
                      s.features.complimentary === true ? (
                        <small>Complimentary</small>
                      ) : null}
                    </td>
                    <td>{dayLabel(s.startsAt)}</td>
                    <td>{s.endsAt && dayLabel(s.endsAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No active subscribers in this group.</p>
        )}
        <Pager
          page={page}
          size={30}
          count={total}
          href={(n) =>
            "/admin/subscriptions?plan=" + (filter ?? "") + "&p=" + n
          }
        />
      </section>
    </div>
  );
}
