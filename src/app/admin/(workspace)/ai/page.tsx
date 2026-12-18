import { requireRole } from "@/server/auth/session";
import { BudgetPanel, EvaCosts } from "./EvaCosts";
import { currentPolicy } from "@/server/ai/eva-spend";
import { evaRevision, includedChat, inventoryOnly } from "@/server/ai/eva-policy";
import { costInRupees, getInrQuote } from "@/server/admin/inr-costs";
import { providerCost } from "@/server/admin/provider-costs";
import { prisma } from "@/server/db";
import { failureLabel } from "@/server/admin/ai-failures";
import { authorModel, economy, advanced } from "@/server/ai/eva-policy";
import { localDateKey } from "@/server/platform/utils";

export const dynamic = "force-dynamic";
export const metadata = { title: "AI usage" };

export default async function AdminAiPage() {
  await requireRole(["PLATFORM_ADMIN"]);
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const [models, queue, openai, anthropic, quote, policy] = await Promise.all([
    prisma.aIUsageLog.groupBy({ by: ["provider", "model"], where: { createdAt: { gte: start } },
      _count: { _all: true, estimatedUsd: true }, _sum: { inputTokens: true, outputTokens: true, estimatedUsd: true } }),
    prisma.paperPreparation.groupBy({ by: ["day", "state"], where: { day: { gte: localDateKey(now) } }, _count: { _all: true }, orderBy: { day: "asc" } }),
    providerCost("OpenAI", start), providerCost("Anthropic", start), getInrQuote(),
    includedChat() ? currentPolicy() : null,
  ]);
  const issues = await prisma.aIUsageLog.groupBy({
    by:["provider","operation","error"],where:{createdAt:{gte:start},success:false},
    _count:{_all:true,inputTokens:true},_max:{createdAt:true},orderBy:{_max:{createdAt:"desc"}}
  });
  const failures = new Map<string,{provider:string; operation:string; reason:string; count:number; metered:number; last:Date}>();
  for (const r of issues) {
    const reason=failureLabel(r.error),id=JSON.stringify([r.provider,r.operation,reason]);
    const group=failures.get(id)??{provider:r.provider,operation:r.operation,reason,count:0,metered:0,last:r._max.createdAt!};
    group.count+=r._count._all;
    group.metered+=r._count.inputTokens;
    failures.set(id,group);
  }
  return <div className="tp-stack tp-gap-20">
    <header className="tp-page-head"><div><h1>AI usage</h1><p>{start.toLocaleDateString("en-IN", {month:"long",year:"numeric",timeZone:"UTC"})} · Month to date (UTC)</p></div></header>
    <section className="tp-admin-grid">
      {([[ "OpenAI", authorModel, openai ],[ "Anthropic", economy+" · "+advanced, anthropic ]] as const).map(([name, model, billed]) =>
        <article className="tp-admin-stat" key={name}><strong>{name}</strong><span>{inventoryOnly()?(name==="Anthropic"?"Haiku 5.5 · Sonnet 5.5":"No pilot route"):model}</span><p>Provider-reported cost</p><b>{costInRupees(billed, quote)}</b>
          {typeof billed==="number" && <p>Difference from recorded usage · {costInRupees(billed-models.filter(m=>m.provider===name.toLowerCase()).reduce((s,m)=>s+Number(m._sum.estimatedUsd??0),0),quote)}</p>}
        </article>)}
    </section>
    {policy && <BudgetPanel policy={policy} />}
    <section className="tp-card tp-card-pad"><h2>Metered usage</h2><p>Estimates use recorded tokens and model prices. All costs use the {quote.date} reference rate of ₹{quote.rate} per US dollar. Coverage counts calls with a recorded price.</p>
      {models.length ? <div className="tp-table-wrap"><table className="tp-table"><thead><tr><th>Provider / model</th><th>Calls</th><th>Input tokens</th><th>Output tokens</th><th>Estimated cost (₹)</th><th>Coverage</th></tr></thead><tbody>
        {models.map(m => <tr key={m.provider + m.model}><th>{m.provider} · {m.model}</th><td>{m._count._all}</td><td>{m._sum.inputTokens?.toLocaleString() ?? "—"}</td><td>{m._sum.outputTokens?.toLocaleString() ?? "—"}</td><td>{costInRupees(m._sum.estimatedUsd == null ? null : Number(m._sum.estimatedUsd), quote)}</td><td>{m._count.estimatedUsd} / {m._count._all}</td></tr>)}
      </tbody></table></div> : <p>No calls recorded this month.</p>}
    </section>
    {failures.size>0 && <section className="tp-card tp-card-pad tp-stack tp-gap-16">
      <h2>Failed calls this month</h2>
      <p>Calls with reported tokens can still cost money. A rejected question after a successful review is counted separately.</p>
      <div className="tp-table-wrap"><table className="tp-table">
        <thead><tr><th>Provider</th><th>Task</th><th>Reason</th><th>Calls</th><th>With tokens</th><th>Last seen (UTC)</th></tr></thead>
        <tbody>{[...failures].map(([key,r])=><tr key={key}><th>{r.provider}</th><td>{r.operation.replace(/_/g," ")}</td>
          <td>{r.reason}</td><td>{r.count}</td><td>{r.metered}</td><td>{r.last.toISOString().slice(0,16).replace("T"," ")}</td></tr>)}</tbody>
      </table></div>
    </section>}
    {policy && <EvaCosts start={start} policy={policy} enabled full={evaRevision()}/>}
    <section className="tp-card tp-card-pad"><h2>Paper preparation</h2>{queue.length ? <div className="tp-table-wrap"><table className="tp-table"><thead><tr><th>Scheduled day</th><th>Status</th><th>Batches</th></tr></thead><tbody>{queue.map(q => <tr key={q.day+q.state}><th>{q.day}</th><td>{q.state}</td><td>{q._count._all}</td></tr>)}</tbody></table></div> : <p>No upcoming batches scheduled yet.</p>}</section>
  </div>;
}

