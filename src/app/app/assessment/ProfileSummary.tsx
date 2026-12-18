import Link from "next/link";
import { AssessmentUpgrade } from "@/components/platform/app/TrainingWallet";
import { checkoutOptions } from "@/server/platform/checkout-options";
import { levels } from "@/shared/assessment-levels";
import { type Tier,runOf } from "@/shared/discovery";
import { type Discovery } from "@/server/platform/discovery";
import { type LearningCheck } from "@/generated/prisma/client";
import { itemsOf,resultOf } from "@/server/platform/learning-check";
import { evidence } from "@/server/platform/discovery-report";

export async function ProfileSummary({state,row,tier}:{state:Discovery;row:LearningCheck;tier:Tier}){
  const {profile,scope,papers,brain,today}=state;
  // A Basic report may still be the latest one after an upgrade.
  const checkout = state.tier === "pro" ? null : await checkoutOptions(state.userId);
  const standard = state.tier === "standard";
  const current=brain[0], skills=resultOf(current);
  const exam=resultOf(row)!;
  const responses={...profile.answers,...profile.exams[scope]?.answers};
  const run=runOf(row);
  const answered=(row.answers??[]) as number[];
  const stats=evidence(state);
  function measure(...subjects:string[]) {
    const data=skills?.subjects.filter(m=>subjects.includes(m.name));
    return data?.length?data.reduce((n,m)=>n+m.correct,0)+" / "+data.reduce((n,m)=>n+m.total,0)+" correct":null;
  }
  const timed=run?.times??[], duration=run?.seconds??60;
  const onTime=timed.filter(t=>t<=duration).length;
  const pressure=itemsOf(row).slice(-5);
  const fastCorrect=itemsOf(row).filter((q,i)=>q.key===answered[i] && timed[i]<=duration).length;
  const missed=exam.total-exam.correct;
  const signals=[
    ["Academic knowledge",exam.correct+" / "+exam.total+" correct"],
    ["Logical reasoning",measure("Logical reasoning","Pattern reasoning")],
    ["Numerical ability",measure("Numerical ability","Numerical reasoning")],
    ["Memory and recall",measure("Visual recall","Working memory","Delayed recall")],
    ["Attention and concentration",measure("Attention")],
    ["Study habits and routine",[responses.routine,responses.time].filter(Boolean).join(" · ")],
    ["Reading comprehension",measure("Reading comprehension")],
    ["Processing speed",timed.length?Math.round(timed.reduce((n,s)=>n+s,0)/timed.length)+" seconds per question":null],
    ["Analytical thinking",measure("Analytical thinking")],
    ["Time management",timed.length?onTime+" within target · "+fastCorrect+" of those correct":null],
    ["Knowledge retention",stats.values.retention===null?null:stats.values.retention+"% on delayed checks"],
    ["Examination strategy",missed?missed+" to review · Recheck the conditions before choosing.":"All correct · Try a timed set next."],
    ["Performance under time pressure",pressure.length===5 && run?.tier==="pro"?pressure.filter((q,i)=>answered.at(i-5)===q.key && timed.at(i-5)!<=Math.round(duration*.8)).length+" / 5 correct within the shorter target":null],
    ["Decision-making and risk",papers.length?Math.abs(papers.reduce((n,p)=>n+Number(p.negativeMarks),0)).toFixed(2)+" marks lost to penalties on recent papers":null],
    ["Recurring errors",stats.repeat?stats.repeat[0]+" · "+stats.repeat[1]+" papers":papers.length>1?"No repeated topic identified yet":null],
    ["Consistency and adaptability",papers.length?stats.days+" active days over the last 14":null],
    ["Confidence and motivation",[responses.confidence,responses.motivation].filter(Boolean).join(" · ")],
    ["Study environment and constraints",[responses.space,responses.challenge].filter(Boolean).join(" · ")],
  ];
  const month=today.slice(0,7);
  const monthly=papers.filter(p=>state.day(p.submittedAt!).startsWith(month));
  const csv=["Date,Activity,Correct,Incorrect,Skipped,Duration (seconds),Negative marks",
    ...state.completed.filter(r=>r.kind!=="PAPER_REVIEW" && state.day(r.submittedAt!).startsWith(month)).map(r=>{
      const score=resultOf(r)!;
      return [state.day(r.submittedAt!),"Assessment",score.correct,score.total-score.correct,0,runOf(r)?.times.reduce((sum,s)=>sum+s,0)??"",0].join(",");
    }),
    ...monthly.map(p=>[state.day(p.submittedAt!),"Paper",p.correctCount,p.incorrectCount,p.unansweredCount,p.timeTakenSeconds,Number(p.negativeMarks)].join(","))].join("\r\n");
  const previous=state.completed.slice(1).find(c=>runOf(c)?.tier===tier && resultOf(c)?.total===exam.total);
  const focus=skills?.focus;
  return <section className="discovery-card">
    <h2>Your {levels[tier].dimensions} dimensions</h2>
    <p>These observations combine your answers with recorded practice. EVA fills in missing areas as you complete more checks.</p>
    <div className="dimension-list">{signals.slice(0,levels[tier].dimensions).map(([label,value])=>
      <div key={label}><strong>{label}</strong><span>{value||"Waiting for evidence"}</span></div>)}</div>
    {previous && <p>Previous {exam.total}-question check · {resultOf(previous)?.correct} correct on {state.day(previous.submittedAt!)}. This time you got {exam.correct} correct.</p>}
    {tier!=="free" && <p>{focus?"Brain Studio · Practise "+focus.toLowerCase()+" in short sessions.":"Brain Studio · Try a short recall exercise before your next revision session."}</p>}
    {tier==="pro" && <>
      <p>{state.dreamCount>1?"You’re preparing for "+state.dreamCount+" exams. Alternate longer papers and shorter revision blocks across dreams. ":""}{responses.space==="Shared space"?"Try a focus track in Brain Audio before timed practice.":"Try a short relaxation track between sessions in Brain Audio."}</p>
      <div className="discovery-actions"><Link href="/app/reports/weekly">Weekly review</Link>
        <a download={"performance-"+month+".csv"} href={"data:text/csv;charset=utf-8,"+encodeURIComponent(csv)}>Download {month} report</a>
      </div>
    </>}
    {checkout && <AssessmentUpgrade key={state.tier} {...checkout}
      current={standard ? "STANDARD_MONTHLY" : ""}
      offer={standard ? "PRO_MONTHLY" : "STANDARD_MONTHLY"}
      reportOffer />}
  </section>;
}
