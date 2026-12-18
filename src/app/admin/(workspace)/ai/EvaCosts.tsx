import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { cycle } from "@/server/ai/eva-spend";
import styles from "./Budget.module.css";
import { BudgetActions } from "./BudgetActions";
import {
  verifiedRollout,
  defaults,
  limits,
  MICRO,
  policyEvent,
  policySchema,
  type Policy,
} from "@/server/ai/eva-policy";

async function updateBudget(form: FormData) {
  "use server";
  const actor = await requireRole(["PLATFORM_ADMIN"]);
  const next = policySchema.parse(Object.fromEntries(form));
  // The append-only audit entry is also the policy version. No configuration write can bypass it.
  await prisma.auditEvent.create({
    data: {
      actorId: actor.id,
      action: "SET",
      entity: policyEvent,
      entityId: "global",
      detail: JSON.stringify(next),
    },
  });
  revalidatePath("/admin/ai");
}
const money = (n: number) =>
  "₹" +
  n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
const plans = ["standard", "pro"] as const;
const routingOptions = [
  ["economy", "Economy only"],
  ["adaptive", "Adaptive"],
  ["paused", "Pause provider calls"],
] as const;

export function BudgetPanel({ policy }: { policy: Policy }) {
  return (
    <section id="budget-limits" aria-labelledby="budget-title"
      className={`tp-card tp-card-pad tp-stack tp-gap-16 ${styles.panel}`}>
      <div>
        <h2 id="budget-title">Budget limits and routing</h2>
        <p>Monthly limits apply to new requests. Set a limit to zero to pause that category.</p>
      </div>
      <form key={JSON.stringify(policy)} action={updateBudget} className="tp-stack tp-gap-16">
        <BudgetFields policy={policy} />
        <BudgetActions defaults={defaults} />
      </form>
    </section>
  );
}

function BudgetFields({ policy }: { policy: Policy }) {
  function field(key: Exclude<keyof Policy, "routing">, label: string) {
    return <label key={key}>
      <span>{label}</span>
      <input type="number" name={key} required min={key === "fx" ? 100 : 0}
        max={key === "fx" ? 250 : defaults[key]} defaultValue={policy[key]} />
    </label>;
  }
  return <div className={styles.groups}>
    {plans.map(plan => <fieldset key={plan}>
      <legend>{plan === "standard" ? "Standard" : "Pro"}</legend>
      <div className={styles.fields}>
        {field(`${plan}Chat`, "Chat (₹)")}
        {field(`${plan}Assessment`, "Assessments (₹)")}
        {field(`${plan}Training`, "Training (₹)")}
        {field(`${plan}Limit`, "AI replies")}
      </div>
    </fieldset>)}
    <fieldset>
      <legend>Platform</legend>
      <div className={styles.fields}>
        {field("shared", "Shared jobs (₹/month)")}
        {field("fx", "Exchange rate (₹/USD)")}
        <div className={styles.routing} role="radiogroup" aria-labelledby="routing-title">
          <span id="routing-title">Model routing</span>
          <div className={styles.choices}>
            {routingOptions.map(([value, label]) => (
              <label key={value}>
                <input type="radio" name="routing" value={value}
                  defaultChecked={policy.routing === value} required />
                {label}
              </label>
            ))}
          </div>
        </div>
      </div>
    </fieldset>
  </div>;
}
export async function EvaCosts({
  start,
  policy,
  enabled,
  full,
}: {
  full: boolean;
  start: Date;
  policy: Policy;
  enabled: boolean;
}) {
  const checks = await prisma.questionBankCheck.groupBy({by:["passed"],_count:{_all:true}});
  const [spend, charges, messages, payments, versions, support] =
    await Promise.all([
      prisma.aiSpend.groupBy({
        by: ["userId", "bucket", "status"],
        where: { createdAt: { gte: start } },
        _sum: { actual: true, committed: true },
        _count: { _all: true },
      }),
      prisma.activityCharge.groupBy({
        by: ["userId"],
        where: {
          createdAt: { gte: start },
          cost: { gt: 0 },
          OR: [{ paperState: null }, { paperState: "delivered" }],
        },
        _sum: { cost: true },
      }),
      prisma.activityCharge.groupBy({
        by: ["userId"],
        where: {
          operation: { startsWith: "eva/" },
          createdAt: { gte: start },
          reply: { not: null },
        },
        _count: { _all: true },
      }),
      prisma.billingCharge.findMany({
        where: { paidAt: { gte: start } },
        select: {
          amountPaise: true,
          refundedPaise: true,
          checkout: { select: { userId: true } },
        },
      }),
      prisma.auditEvent.findMany({
        where: { entity: policyEvent },
        take: 5,
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { name: true } } },
      }),
      prisma.helpRequest.groupBy({
        by: ["userId"],
        where: {
          userId: { not: null },
          category: "EVA_SUPPORT",
          createdAt: { gte: start },
        },
        _count: { _all: true },
      }),
    ]);
  const ids = new Set(
    [
      ...spend,
      ...charges,
      ...messages,
      ...support,
      ...payments.map((p) => p.checkout),
    ].flatMap((r) => (r.userId ? [r.userId] : [])),
  );
  const [users, cycles] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: [...ids] } },
      select: { id: true, name: true, subscription: true },
    }),
    prisma.aiSpend.groupBy({
      by: ["userId", "period", "bucket"],
      where: { period: { gt: new Date().toISOString(), not: "lifetime" } },
      _sum: { committed: true },
      _count: { _all: true },
    }),
  ]);
  const shared = spend.filter(row => row.bucket === "shared").reduce((s,r) => s + (r._sum.committed ?? 0), 0) / MICRO;
  const bank = spend.filter(row => row.bucket === "bank").reduce((s,r) => s + (r._sum.committed ?? 0), 0) / MICRO;
  const total = spend.reduce((s, r) => s + (r._sum.committed ?? 0), 0) / MICRO;
  const known = spend.reduce((s, r) => s + (r._sum.actual ?? 0), 0) / MICRO;
  const duration =
    Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1) - +start;
  const forecast = bank + ((total-bank) * duration) / Math.max(86400000, Date.now() - +start);
  return (
    <section className="tp-card tp-card-pad tp-stack tp-gap-16">
      <h2>Independent question checks</h2>
      <p>{checks.find(c=>c.passed)?._count._all ?? 0} answers matched · {checks.find(c=>!c.passed)?._count._all ?? 0} held for review</p>
      <p>These counts include prior checks. Reuse requires an unchanged question and a matching exam format.</p>
      <h2>EVA spending · {verifiedRollout() ? "Chat, coaching and training" : enabled ? full ? "Pilot enabled" : "Chat and support only" : "Pilot off"}</h2>
      {verifiedRollout() && <p>Shared jobs · {money(shared)} of {money(policy.shared)} this month (UTC) · {money(Math.max(0,policy.shared - shared))} remaining. Shared work covers catalogue checks, ranking and diagnostic questions.</p>}
      {!full && <p>Only study chat and AI support use these limits. Paper generation, assessments and other training still use their existing policies. The figures below exclude those provider costs.</p>}
      {shared>=policy.shared*0.8 && <p role="status">{policy.shared===0?"Shared jobs are paused.":shared>=policy.shared?"Shared job budget reached.":"Shared jobs have used at least 80% of this month’s budget."}</p>}
      {bank>0 && <p>One-time bank verification · {money(bank)} including unresolved calls. Counted once in the forecast.</p>}
      <p>
        Month to date · {money(known)} metered · {money(total - known)} awaiting
        reconciliation · {money(forecast)} forecast at this pace
      </p>
      <p>
        Spending includes unresolved reservations. Messages include support.
        Average chat cost uses completed AI replies. Contribution uses captured
        payments less refunds, estimated GST, processing and committed AI spend.
        Annual payments appear in the month paid.
      </p>
      <div className="tp-table-wrap">
        <table className="tp-table">
          <thead>
            <tr>
              {[
                "Student",
                "Messages",
                "Chat / average",
                "Training credits",
                "Training ₹",
                "Assessments ₹",
                "Top-up / referral / promo ₹",
                "Failed / uncertain ₹",
                "Current allowance cycle",
                full ? "Receipts less EVA costs" : "Receipts less chat costs",
              ].map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {users.map((user) => {
              const rows = spend.filter((r) => r.userId === user.id);
              const amount = (bucket?: string) =>
                rows
                  .filter((r) => !bucket || r.bucket === bucket)
                  .reduce((sum, r) => sum + (r._sum.committed ?? 0), 0) / MICRO;
              const failed =
                rows
                  .filter((r) => r.status !== "SETTLED")
                  .reduce((s, r) => s + (r._sum.committed ?? 0), 0) / MICRO;
              const replies = rows
                .filter((r) => r.bucket === "chat" && r.status === "SETTLED")
                .reduce((s, r) => s + r._count._all, 0);
              const count = [...messages, ...support]
                .filter((r) => r.userId === user.id)
                .reduce((s, r) => s + r._count._all, 0);
              const cash = payments
                .filter((p) => p.checkout.userId === user.id)
                .reduce(
                  (s, p) =>
                    s +
                    ((p.amountPaise - p.refundedPaise) / 1.18 -
                      p.amountPaise * 0.0236) /
                      100,
                  0,
                );
              const period = cycle(user.subscription);
              const p = limits(
                policy,
                user.subscription?.plan === "PRO_MONTHLY",
              );
              const active = cycles.filter(
                (r) => r.userId === user.id && r.period === period,
              );
              const used =
                active.reduce((s, r) => s + (r._sum.committed ?? 0), 0) / MICRO;
              const buckets = (full ? ["chat", "assessment", "training"] as const : ["chat"] as const).map(
                (k) => {
                  const row = active.find((r) => r.bucket === k),
                    n = (row?._sum.committed ?? 0) / MICRO;
                  return (
                    <div key={k}>
                      {n >= p[k] * 0.8 ? "⚠ " : ""}
                      {k} · {money(n)} / {p[k]}{" "}
                      {k === "chat" &&
                        " · " +
                          (row?._count._all ?? 0) +
                          "/" +
                          p.replies +
                          " calls"}
                    </div>
                  );
                },
              );
              return (
                <tr key={user.id}>
                  <th>
                    {user.name}
                    <br />
                    <small>{user.id}</small>
                  </th>
                  <td>{count}</td>
                  <td>
                    {money(amount("chat"))} /{" "}
                    {replies ? money(amount("chat") / replies) : "—"}
                  </td>
                  <td>
                    {charges.find((c) => c.userId === user.id)?._sum.cost ?? 0}
                  </td>
                  <td>{money(amount("training"))}</td>
                  <td>{money(amount("assessment"))}</td>
                  <td>
                    {["topup", "referral", "promotion"]
                      .map((k) => money(amount(k)))
                      .join(" / ")}
                  </td>
                  <td>{money(failed)}</td>
                  <td>
                    {period === "inactive" ? (
                      "Inactive"
                    ) : (
                      <>
                        {buckets}
                        <strong>
                          {(full ? p.total : p.chat) ? Math.round((used / (full ? p.total : p.chat)) * 100) : 100}%
                          · {money(Math.max(0, (full ? p.total : p.chat) - used))} left
                        </strong>
                      </>
                    )}
                  </td>
                  <td>{money(cash - amount())}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!users.length && <p>No student activity recorded this month.</p>}
      {versions.length > 0 && <h3>Recent budget changes</h3>}
      {versions.map((v) => (
        <p key={v.id} style={{ overflowWrap: "anywhere" }}>
          {v.createdAt.toISOString()} · {v.actor.name} · {v.detail}
        </p>
      ))}
    </section>
  );
}
