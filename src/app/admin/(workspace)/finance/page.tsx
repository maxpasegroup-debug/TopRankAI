import { TrendLine } from "@/components/platform/ReportCharts";
import { randomUUID } from "node:crypto";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import {
  financeTotals,
  dayLabel,
  money,
  rangeFor,
} from "@/server/admin/reporting";
import {
  Metric,
  Pager,
  Period,
  pageNumber,
} from "@/components/platform/admin/Reports";
import { MemberDialog } from "@/components/platform/admin/MemberDialog";
import { OpsAction } from "@/components/platform/admin/OpsAction";
import { addExpense } from "@/server/actions/admin-ops";
import { localDateKey } from "@/server/platform/utils";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ days?: string; p?: string }>;
}) {
  await requireRole(["PLATFORM_ADMIN"]);
  const params = await searchParams,
    { from, until, days } = rangeFor(params.days),
    page = pageNumber(params.p);
  const [totals, charges, costs] = await Promise.all([
    financeTotals(from, until),
    prisma.billingCharge.findMany({
      where: { paidAt: { gte: from, lt: until } },
      skip: (page - 1) * 30,
      take: 30,
      orderBy: [{ paidAt: "desc" }, { id: "asc" }],
      include: {
        checkout: {
          select: { product: true, user: { select: { email: true } } },
        },
      },
    }),
    prisma.operatingExpense.findMany({
      where: {
        incurredOn: {
          gte: new Date(localDateKey(from) + "T00:00Z"),
          lt: new Date(localDateKey(until) + "T00:00Z"),
        },
      },
      orderBy: { incurredOn: "desc" },
    }),
  ]);
  const payments = await prisma.$queryRaw<
    { day: string; amount: number }[]
  >`SELECT to_char(("paidAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD') AS day, sum("amountPaise"-"refundedPaise")::float8 / 100 AS amount FROM "BillingCharge" WHERE "paidAt">=${from} AND "paidAt"<${until} GROUP BY 1 ORDER BY 1`;
  const series = Array.from({ length: days }, (_, i) => {
    const key = localDateKey(new Date(+from + i * 86400000));
    return {
      label: key.slice(5),
      value: payments.find((p) => p.day === key)?.amount ?? 0,
    };
  });
  return (
    <div className="ops">
      <header>
        <div>
          <h1>Finance</h1>
          <p>Captured payments and costs in INR.</p>
        </div>
        <Period path="/admin/finance" days={days} />
      </header>
      <div className="ops-metrics">
        <Metric label="Gross collections" value={money(totals.gross)} />
        <Metric
          label="Refunds on these charges"
          value={money(totals.refunds)}
        />
        <Metric label="Net collections" value={money(totals.net)} />
        <Metric
          label="Estimated profit"
          value={totals.costCount ? money(totals.estimated) : "—"}
          note={
            totals.costCount
              ? "Net collections less recorded expenses"
              : "Record costs to calculate profit"
          }
        />
      </div>
      <section className="ops-card">
        <h2>Collections after refunds</h2>
        <TrendLine color="#8c66ba" points={series} label="Rupees by payment date" />
      </section>
      <section className="ops-card">
        <h2>
          Transactions <small>{totals.charges}</small>
        </h2>
        {charges.length ? (
          <div className="ops-table">
            <table>
              <thead>
                <tr>
                  {[
                    "Payment",
                    "Account",
                    "Product",
                    "Received",
                    "Refunded",
                  ].map((k) => (
                    <th key={k}>{k}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {charges.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <b>{dayLabel(c.paidAt)}</b>
                      <small>{c.id}</small>
                    </td>
                    <td>{c.checkout.user.email}</td>
                    <td>{c.checkout.product.replace(/_/g, " ")}</td>
                    <td>{money(c.amountPaise)}</td>
                    <td>{money(c.refundedPaise)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>No captured payments in this period.</p>
        )}
        <Pager
          page={page}
          size={30}
          count={totals.charges}
          href={(n) => "/admin/finance?days=" + days + "&p=" + n}
        />
      </section>
      <section className="ops-card">
        <header>
          <div>
            <h2>Operating expenses</h2>
            <p>
              Include payment fees, taxes and operating costs to estimate
              profit.
            </p>
          </div>
          <MemberDialog label="Record expense">
            <OpsAction action={addExpense}>
              <input type="hidden" name="requestId" value={randomUUID()} />
              <label>
                Description
                <input name="label" required maxLength={140} />
              </label>
              <label>
                Amount in rupees
                <input
                  type="number"
                  min=".01"
                  step=".01"
                  name="amount"
                  required
                />
              </label>
              <label>
                Date
                <input
                  type="date"
                  name="date"
                  defaultValue={localDateKey(new Date())}
                  required
                />
              </label>
              <button className="tp-btn">Save expense</button>
            </OpsAction>
          </MemberDialog>
        </header>
        {costs.map((c) => (
          <div className="ops-line" key={c.id}>
            <span>
              {c.label}
              <small>{dayLabel(c.incurredOn)}</small>
            </span>
            <b>{money(c.amountPaise)}</b>
          </div>
        ))}
        {!costs.length && <p>No expenses recorded for this period.</p>}
      </section>
    </div>
  );
}
