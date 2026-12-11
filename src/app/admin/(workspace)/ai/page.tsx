import { requireRole } from "@/server/auth/session";
import { providerCost } from "@/server/admin/provider-costs";
import { prisma } from "@/server/db";
import { aiConfiguration } from "@/server/env";
import { localDateKey } from "@/server/platform/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "AI usage" };

export default async function AdminAiPage() {
  await requireRole(["PLATFORM_ADMIN"]);
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [models, queue, openai, anthropic] = await Promise.all([
    prisma.aIUsageLog.groupBy({ by: ["provider", "model"], where: { createdAt: { gte: start } },
      _count: { _all: true, estimatedUsd: true }, _sum: { inputTokens: true, outputTokens: true, estimatedUsd: true } }),
    prisma.paperPreparation.groupBy({ by: ["day", "state"], where: { day: { gte: localDateKey(now) } }, _count: { _all: true }, orderBy: { day: "asc" } }),
    providerCost("OpenAI", start), providerCost("Anthropic", start),
  ]);
  const config = aiConfiguration();
  return <div className="tp-stack tp-gap-20">
    <header className="tp-page-head"><div><h1>AI usage</h1><p>{start.toLocaleDateString("en-IN", {month:"long",year:"numeric",timeZone:"UTC"})} · Month to date (UTC)</p></div></header>
    <section className="tp-admin-grid">
      {[[ "OpenAI", config.model, openai ],[ "Anthropic", config.reviewer, anthropic ]].map(([name, model, billed]) =>
        <article className="tp-admin-stat" key={name}><strong>{name}</strong><span>{model}</span><p>Provider-reported cost</p><b>{billed}</b></article>)}
    </section>
    <section className="tp-card tp-card-pad"><h2>Metered usage</h2><p>Estimated USD uses recorded tokens and model rates. Coverage shows how many calls have a price.</p>
      {models.length ? <div className="tp-table-wrap"><table className="tp-table"><thead><tr><th>Provider / model</th><th>Calls</th><th>Input tokens</th><th>Output tokens</th><th>Estimated USD</th><th>Coverage</th></tr></thead><tbody>
        {models.map(m => <tr key={m.provider + m.model}><th>{m.provider} · {m.model}</th><td>{m._count._all}</td><td>{m._sum.inputTokens?.toLocaleString() ?? "—"}</td><td>{m._sum.outputTokens?.toLocaleString() ?? "—"}</td><td>{m._sum.estimatedUsd?.toFixed(4) ?? "—"}</td><td>{m._count.estimatedUsd} / {m._count._all}</td></tr>)}
      </tbody></table></div> : <p>No calls recorded this month.</p>}
    </section>
    <section className="tp-card tp-card-pad"><h2>Paper preparation</h2>{queue.length ? <div className="tp-table-wrap"><table className="tp-table"><thead><tr><th>Scheduled day</th><th>Status</th><th>Batches</th></tr></thead><tbody>{queue.map(q => <tr key={q.day+q.state}><th>{q.day}</th><td>{q.state}</td><td>{q._count._all}</td></tr>)}</tbody></table></div> : <p>No upcoming batches scheduled yet.</p>}</section>
  </div>;
}

