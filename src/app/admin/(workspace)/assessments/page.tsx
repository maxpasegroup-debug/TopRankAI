import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { jsonValue, policy } from "@/server/platform/discovery";
import { activities, intervals, modelChoices, weights, type Activity } from "@/shared/discovery";
import "./policy.css";
export const metadata={title:"Assessment settings"};
const names=["strategy","intensive"] as Activity[];
const frequencies=["final","correction"] as (keyof typeof intervals)[];
const factors=Object.keys(weights) as (keyof typeof weights)[];
async function save(form:FormData){
  "use server";
  const admin=await requireRole(["PLATFORM_ADMIN"]);
  const input=(name:string,min:number,max:number)=>z.coerce.number().int().min(min).max(max).safeParse(form.get(name) || NaN);
  const prices={... (await policy(prisma)).prices}, days={...intervals}, scoring={...weights};
  const fail="/admin/assessments?status=invalid";
  for(const activity of names) {
    if(activity==="initial") continue;
    const n=input(activity,0,100); if(!n.success) redirect(fail);
    prices[activity]=n.data;
  }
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
  const rules=jsonValue({prices,days,weights:scoring,enabled:form.has("verified"),
    standard:names.filter(name=>name==="initial"||form.has("standard-"+name)),
    pro:names.filter(name=>name==="initial"||form.has("pro-"+name)),
    standardModel:models.parse(form.get("standardModel")),proModel:models.parse(form.get("proModel"))});
  await prisma.$transaction([
    prisma.assessmentPolicy.upsert({where:{id:"current"},create:{id:"current",rules},update:{rules}}),
    prisma.auditEvent.create({data:{actorId:admin.id,action:"ASSESSMENT_RULES_UPDATED",entity:"AssessmentPolicy",entityId:"current",detail:JSON.stringify(rules)}}),
  ]);
  revalidatePath("/app/assessment");redirect("/admin/assessments?status=saved");
}

export default async function AssessmentSettings({searchParams}:{searchParams:Promise<{status?:string}>}) {
  await requireRole(["PLATFORM_ADMIN"]);
  const rules=await policy(prisma),status=(await searchParams).status;
  return <div className="ops"><header><h1>Assessments</h1></header>
    <form action={save} className="assessment-policy">
      {status && <p role="status">{status==="saved"?"Assessment settings saved.":"Check the amounts, periods and weights. The weights must total 100%."}</p>}
      <section className="ops-card"><h2>Credits and plan allowances</h2>
        <p>Scheduled checks are included. Comprehensive reviews run every 90, 30 or 15 days for Basic, Hybrid and Elite Hybrid. Check a plan to include optional AI reports.</p>
        <label className="policy-confirm"><input name="verified" type="checkbox" defaultChecked={rules.enabled}/> I’ve verified operating costs. Enable charges for optional AI reports.</label>
        <div className="policy-row"><b>Activity</b><b>Credits</b><b>Standard</b><b>Pro</b></div>
        {names.map(name=><div className="policy-row" key={name}>
          <label htmlFor={name}>{activities[name]}</label>
          <input type="number" id={name} name={name} min={0} max={100} defaultValue={rules.prices[name]} required disabled={name==="initial"}/>
          {(["standard","pro"] as const).map(tier=><input type="checkbox" key={tier} name={tier+"-"+name} aria-label={tier+" includes "+activities[name]}
            defaultChecked={rules[tier].includes(name)} disabled={name==="initial" || (tier==="standard" && name==="intensive") || (tier==="pro" && name==="strategy")}/>)}
        </div>)}
      </section>
      <section className="ops-card"><h2>Review intervals in days</h2><p>Final sets how many days before the target to offer a readiness check.</p>
        <div className="policy-fields">{frequencies.map(f=><label key={f}>{f}<input required type="number" min="1" max="365" name={"days-"+f} defaultValue={rules.days[f]}/></label>)}</div>
      </section>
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
