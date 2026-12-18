import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { jsonValue, policy } from "@/server/platform/discovery";
import { defaultPolicy, intervals, modelChoices, weights } from "@/shared/discovery";
import "./policy.css";
export const metadata={title:"Assessment settings"};
const frequencies=["final","correction"] as (keyof typeof intervals)[];
const factors=Object.keys(weights) as (keyof typeof weights)[];
async function save(form:FormData){
  "use server";
  const admin=await requireRole(["PLATFORM_ADMIN"]);
  const input=(name:string,min:number,max:number)=>z.coerce.number().int().min(min).max(max).safeParse(form.get(name) || NaN);
  const prices=defaultPolicy.prices, days={...intervals}, scoring={...weights};
  const fail="/admin/assessments?status=invalid";
  for(const name of frequencies) {
    const n=input("days-"+name,1,365); if(!n.success) redirect(fail);
    days[name]=n.data;
  }
  for(const name of factors){
    const n=input("weight-"+name,1,100); if(!n.success) redirect(fail);
    scoring[name]=n.data;
  }
  if(Object.values(scoring).reduce((a,b)=>a+b,0)!==100) redirect(fail);
  const models=z.enum(modelChoices);
  const intervalsDays=form.getAll("recallDays").map(Number);
  if(intervalsDays.length!==5 || intervalsDays.some((day,i)=>!Number.isInteger(day) || day<1 || day>180 || (i>0 && day<=intervalsDays[i-1])))redirect(fail);
  const rules=jsonValue({prices,days,weights:scoring,enabled:false,standard:defaultPolicy.standard,pro:defaultPolicy.pro,
    standardModel:models.parse(form.get("standardModel")),proModel:models.parse(form.get("proModel"))});
  await prisma.$transaction([
    prisma.coachingRule.update({where:{id:"current"},data:{intervals:intervalsDays}}),
    prisma.assessmentPolicy.upsert({where:{id:"current"},create:{id:"current",rules},update:{rules}}),
    prisma.auditEvent.create({data:{actorId:admin.id,action:"ASSESSMENT_RULES_UPDATED",entity:"AssessmentPolicy",entityId:"current",detail:JSON.stringify({rules,intervalsDays})}}),
  ]);
  revalidatePath("/app/assessment");redirect("/admin/assessments?status=saved");
}

export default async function AssessmentSettings({searchParams}:{searchParams:Promise<{status?:string}>}) {
  await requireRole(["PLATFORM_ADMIN"]);
  const coaching=await prisma.coachingRule.findUniqueOrThrow({where:{id:"current"}});
  const rules=await policy(prisma),status=(await searchParams).status;
  return <div className="ops"><header><h1>Assessments</h1></header>
    <form action={save} className="assessment-policy">
      {status && <p role="status">{status==="saved"?"Assessment settings saved.":"Check the intervals and weights. The weights must total 100%."}</p>}
      <section className="ops-card"><h2>Assessment schedule</h2><p>Basic assessments repeat every 90 days, Hybrid every 30 and Elite Hybrid every 15. Assessment reports are included for eligible students. These settings control when EVA checks progress and how it calculates preparation scores.</p></section>
      <section className="ops-card"><h2>Review intervals in days</h2><p>Final sets how many days before the target to offer a readiness check.</p>
        <div className="policy-fields">{frequencies.map(f=><label key={f}>{f==="final"?"Days before the exam":"Days before a fresh topic check"}<input required type="number" min="1" max="365" name={"days-"+f} defaultValue={rules.days[f]}/></label>)}</div>
      </section>
      <section className="ops-card"><h2>Recall schedule</h2><p>Choose five increasing day numbers after a correct first check. Late answers keep the minimum gap. A missed check restarts correction.</p>
      <div className="policy-fields">{coaching.intervals.map((day,i)=><label key={i}>Recall {i+1}<input type="number" name="recallDays" min="1" max="180" required defaultValue={day}/></label>)}</div></section>
      <section className="ops-card"><h2>Preparation index weights (%)</h2><p>These provisional weights apply equally to every learner. Total must be 100%.</p>
        <div className="policy-fields">{factors.map(f=><label key={f}>{f}<input required type="number" min="1" max="100" name={"weight-"+f} defaultValue={rules.weights[f]}/></label>)}</div>
      </section>
      <section className="ops-card"><h2>EVA interpretation</h2><p>Default and Exam use the configured OpenAI models. Reviewer uses the configured Anthropic model. Rules only disables optional AI interpretation. Scoring always uses recorded answers.</p>
        <div className="policy-fields">{(["standard","pro"] as const).map(tier=><label key={tier}>{tier}
          <select name={tier+"Model"} defaultValue={rules[tier+"Model" as "standardModel"|"proModel"]}>{modelChoices.map(m=><option key={m}>{m}</option>)}</select></label>)}</div>
      </section>
      <button className="tp-btn">Save assessment settings</button>
    </form>
  </div>;
}
