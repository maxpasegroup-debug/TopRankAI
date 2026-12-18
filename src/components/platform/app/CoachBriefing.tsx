import Link from "next/link";
import {prisma} from "@/server/db";
import {getPlan} from "@/server/platform/coaching-programme";
import {getDreamBook} from "@/server/platform/studio-dreams";

// The briefing and the action page use the same evidence and learner clock.
export async function CoachBriefing({userId}:{userId:string}){
  const state=await getPlan(prisma,userId,await getDreamBook(userId));
  if(!state)return null;
  if(state.tier==="standard")return <Link className="tp-btn tp-btn-ghost" href="/app/coach">EVA Focus · Review my study plan →</Link>;
  const {plan,profile}=state, first=plan.blocks[0];
  const minutes=plan.blocks.reduce((n,b)=>n+b.minutes,0);
  return <section className="studio-panel world-briefing">
    <div><small>EVA Apex · {plan.phase}</small>
      <h2>{plan.paused?"Training paused":first?first.title:"Check your study schedule"}</h2>
      {first && <p>{first.minutes} min first · {minutes} min planned today{profile.topics.some(t=>t.ready&&t.stage>0)?" · Recall due":""}</p>}
    </div>
    <Link className="tp-btn" href="/app/coach">{plan.paused?"Edit schedule":"View today’s plan"} →</Link>
  </section>
}
