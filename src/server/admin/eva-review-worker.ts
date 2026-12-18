import { prisma } from "@/server/db";
import { logger } from "@/server/logger";
import { BudgetError, currentPolicy } from "@/server/ai/eva-spend";
import { claudeReviewSchema, generateStructured } from "@/server/ai/providers";
import { collectPatterns } from "./eva-observations";
import { responseSchema, reviewPrompt, reviewWindow, validateIdeas, type Summary } from "./eva-review";

const system = [
  "You are EVA, a product adviser for TopRank AI, a student exam preparation service.",
  "Use only the supplied learning patterns. Recommend zero to three distinct small changes to the website.",
  "TopRank already has Dream Book goals, daily papers, mistake review, assessments, Brain Studio games, EVA coaching, progress reports and support.",
  "Recommend a specific improvement to those experiences. Consider exam readiness, independent thinking, reflection, communication, confidence and self-management.",
  "Never assign personality traits or IQ, diagnose anyone, speculate about individuals or claim a cause or promised result.",
  "Each idea needs one exact input signal, a short action title, a concrete change with an example of what a student will see, and a measurable way to check the result.",
  "Use plain English. Do not invent numbers, manufacture evidence, suggest surveillance, sell upgrades or refer to named individuals.",
  "Prefer fresh ideas. Skip recently suggested themes unless a different intervention is warranted. Return an empty suggestions array when evidence is insufficient.",
].join(" ");

// A unique day and an atomic claim tolerate overlapping deployments. The same
// daily spend key also prevents a stale worker from paying for a second call.
export async function runSiteReview(now=new Date()) {
  const window=reviewWindow(now);
  const {day,start}=window;
  const table=prisma.evaSiteReview;
  const existing=await table.findUnique({where:{day},select:{status:true,updatedAt:true}});
  if(existing && (["READY","FAILED"].includes(existing.status) ||
    +existing.updatedAt>+now-30*60_000)) return;
  if(!existing) await table.createMany({data:[{day}],skipDuplicates:true});
  const claim=await table.updateMany({
    where:{day,OR:[{status:"QUEUED"},{status:{in:["RUNNING","PAUSED","UNAVAILABLE"]},updatedAt:{lte:new Date(+now-30*60_000)}}]},
    data:{status:"RUNNING",attempts:{increment:1},updatedAt:now},
  });
  if(!claim.count) return;
  let summary:Summary|undefined;
  const finish=(status:"READY"|"PAUSED"|"UNAVAILABLE"|"FAILED",suggestions:ReturnType<typeof validateIdeas>=[])=>
    table.updateMany({where:{day,status:"RUNNING",updatedAt:now},
      data:{status,summary,suggestions,finishedAt:new Date()}});
  try {
    summary=await collectPatterns(window);
    if(!summary.patterns.length) return finish("READY");
    const policy=await currentPolicy();
    if(!policy.shared || policy.routing==="paused") return finish("PAUSED");
    const history=await table.findMany({where:{day:{gte:start,lt:day},status:"READY"},
      orderBy:{day:"desc"},take:3,select:{suggestions:true}});
    const recent=history.flatMap(row=>{
      const result=responseSchema.safeParse({suggestions:row.suggestions});
      return result.success ? result.data.suggestions.map(i=>i.signal) : [];
    });
    const result=await generateStructured({
      operation:"eva_site_review",requestKey:"eva-site-review/"+day,role:"review",
      system,prompt:reviewPrompt(summary,recent),maxOutputTokens:1400,
      schema:responseSchema,reviewOutputSchema:claudeReviewSchema(responseSchema),
    });
    if(!result.ok) return finish(result.code==="NOT_CONFIGURED"?"UNAVAILABLE":"FAILED");
    return finish("READY",validateIdeas(result.data,summary));
  } catch(error) {
    if(error instanceof BudgetError) return finish("PAUSED");
    logger.warn({day},"EVA site review could not finish");
    return finish("FAILED");
  }
}

let timer: NodeJS.Timeout | undefined;
export function startSiteReviews() {
  if(timer) return;
  const tick=()=>runSiteReview().catch(()=>logger.warn("EVA site review scheduler unavailable"));
  void tick();
  timer=setInterval(tick,10*60_000).unref();
}
