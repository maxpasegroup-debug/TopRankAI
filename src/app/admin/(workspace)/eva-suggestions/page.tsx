import {revalidatePath} from "next/cache";
import {experiments} from "@/server/admin/review-gaps";
import Link from "next/link";
import type { Prisma } from "@/generated/prisma/client";
import { Icon } from "@/components/platform/Icon";
import { Pager, pageNumber } from "@/components/platform/admin/Reports";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { reviewWindow, signals, type Signal } from "@/server/admin/eva-review";
import { studentsOnly } from "@/server/admin/eva-observations";
import { shiftDay } from "@/shared/study-calendar";
import { StudentReview } from "./StudentReview";
import styles from "./review.module.css";

export const metadata = { title: "EVA Suggestions" };
export const dynamic = "force-dynamic";

const format = (day:string) => new Date(day).toLocaleDateString("en-IN",{
  day:"numeric",month:"short",year:"numeric",timeZone:"UTC",
});
const path="/admin/eva-suggestions";
async function retire(form:FormData){
  "use server";
  const admin=await requireRole(["PLATFORM_ADMIN"]);
  const key=String(form.get("idea"));
  if(!Object.prototype.hasOwnProperty.call(experiments,key))return;
  const retired=form.get("retire")==="yes";
  await prisma.$transaction(async tx=>{
    const item=await tx.coachingRule.findUniqueOrThrow({where:{id:"current"}});
    const ideas=new Set(item.retiredIdeas);
    if(retired)ideas.add(key);else ideas.delete(key);
    await tx.coachingRule.update({where:{id:"current",updatedAt:item.updatedAt},data:{retiredIdeas:[...ideas]}});
    await tx.auditEvent.create({data:{actorId:admin.id,action:retired?"RETIRE_EVA_IDEA":"RESTORE_EVA_IDEA",entity:"CoachingRule",entityId:key}});
  });
  revalidatePath(path);
}
const size=15;
type Query={day?:string;q?:string;filter?:string;p?:string};

export default async function SuggestionsPage({searchParams}:{searchParams:Promise<Query>}){
  await requireRole(["PLATFORM_ADMIN"]);
  const params=await searchParams;
  const today=reviewWindow(new Date()).day;
  const rule=await prisma.coachingRule.findUniqueOrThrow({where:{id:"current"}});
  const firstDay=reviewWindow(rule.observationsFrom).day;
  const dates=await prisma.evaSiteReview.findMany({
    where:{day:{gte:shiftDay(today,-29),lte:today},status:"STUDENTS"},
    select:{day:true},orderBy:{day:"desc"},take:30,
  });
  const day=dates.find(d=>d.day===params.day)?.day ?? today;
  const periodStart=shiftDay(day,-7)<firstDay?firstDay:shiftDay(day,-7);
  const history=[today,...dates.map(d=>d.day).filter(d=>d!==today)];
  const q=typeof params.q==="string"?params.q.trim().slice(0,120):"";
  const filter=typeof params.filter==="string" && (["ideas","none","pending"].includes(params.filter) ||
    Object.prototype.hasOwnProperty.call(signals,params.filter)) ? params.filter : "";
  const snapshot={day,user:studentsOnly};
  const review:Prisma.EvaStudentReviewWhereInput={day};
  if(filter==="ideas") review.focus={not:null};
  else if(filter==="none") { review.status="READY"; review.focus=null; }
  else if(filter) review.focus=filter;
  const where:Prisma.UserWhereInput={
    ...studentsOnly,
    ...(q ? {name:{contains:q,mode:"insensitive"}} : {}),
    ...(day!==today ? {AND:[{evaReviews:{some:{day}}}]} : {}),
    ...(filter==="pending" ? {evaReviews:{none:{day,status:"READY"}}}
      : filter ? {evaReviews:{some:review}} : {}),
  };
  const [count,students,groups]=await Promise.all([
    prisma.user.count({where}),
    prisma.user.count({where:{...studentsOnly,...(day===today?{}:{evaReviews:{some:{day}}})}}),
    prisma.evaStudentReview.groupBy({by:["focus"],where:{...snapshot,status:"READY"},_count:{_all:true}}),
  ]);
  const page=Math.min(pageNumber(params.p),Math.max(1,Math.ceil(count/size)));
  const rows=await prisma.user.findMany({
    where,orderBy:[{name:"asc"},{id:"asc"}],skip:(page-1)*size,take:size,
    select:{id:true,name:true,createdAt:true,
      evaReviews:{where:{day},select:{status:true,evidence:true,advice:true},take:1}},
  });
  const themes=groups.flatMap(g=>g.focus && Object.prototype.hasOwnProperty.call(signals,g.focus)
    ? [{key:g.focus as Signal,count:g._count._all}] : []).sort((a,b)=>b.count-a.count);
  const complete=groups.reduce((sum,g)=>sum+g._count._all,0);
  const suggested=themes.reduce((sum,g)=>sum+g.count,0);
  const href=(p:number)=>path+"?"+new URLSearchParams({day,q,filter,p:String(p)});
  return <div className={styles.page}>
    <section className={styles.hero}>
      <div className={styles.top}>
        <div>
          <span className={styles.eyebrow}><Icon name="spark" size={16}/> EVA Suggestions · {format(day)}</span>
          <h1>Student reviews</h1>
          <p>{day<=firstDay?"No suggestion yet · Collecting new study activity":format(periodStart)+" – "+format(shiftDay(day,-1))+" · IST"}</p>
        </div>
        <dl className={styles.stats}>
          <div><dt>Students</dt><dd>{students}</dd></div>
          <div><dt>AI reviews</dt><dd>{complete}</dd></div>
          <div><dt>Site ideas</dt><dd>{suggested}</dd></div>
        </dl>
      </div>
    </section>
    <form key={JSON.stringify([day,q,filter])} className={styles.filters} method="get">
      <label>Student<input className="tp-input" type="search" name="q" placeholder="Search by name" defaultValue={q} maxLength={120}/></label>
      <label>Show<select className="tp-input" defaultValue={filter} name="filter">
        <option value="">All students</option>
        <option value="ideas">With a site idea</option>
        <option value="none">No change suggested</option>
        <option value="pending">No AI review yet</option>
        {themes.map(t=><option key={t.key} value={t.key}>{signals[t.key][0]} ({t.count})</option>)}
      </select></label>
      <label>Review date<select className="tp-input" defaultValue={day} name="day">
        {history.map(d=><option key={d} value={d}>{d===today?"Today":format(d)}</option>)}
      </select></label>
      <button className="tp-btn">Apply</button>
    </form>
    {(q||filter) && <div className={styles.top}><strong>{count} matching {count===1?"student":"students"}</strong>
      <Link className="tp-btn tp-btn-ghost tp-btn-sm" href={path+"?day="+day}>Clear filters</Link></div>}
    {rows.map(student=><StudentReview key={student.id} name={student.name}
      signedUpToday={student.createdAt>=new Date(day+"T00:00:00+05:30")} review={student.evaReviews[0]}/>)}
    {!rows.length && <p role="status">{q||filter?"No students match these filters.":"No active students to review yet."}</p>}
    <Pager page={page} count={count} size={size} href={href}/>
    {!!themes.length && <section className={styles.themes}>
      <h2>Site improvements from these reviews</h2>
      <p>Choose a theme to see the students and the changes EVA recommended for them.</p>
      <div>{themes.map(t=><Link key={t.key} href={path+"?day="+day+"&filter="+t.key}>
        {signals[t.key][0]} <strong>{t.count}</strong> <Icon name="arrow-right" size={14}/>
      </Link>)}</div>
    </section>}
    {(themes.length>0||rule.retiredIdeas.length>0) && <section className={styles.themes}><h2>Manage recommendations</h2>
      <p>Retire an idea when it ships. It will stay in the original review and will be excluded from future suggestions.</p>
      {Object.entries(experiments).map(([key,e])=>{const retired=rule.retiredIdeas.includes(key);
        if(!retired && !themes.some(t=>t.key===key))return null;
        return <form key={key} action={retire} className={styles.top}><input type="hidden" name="idea" value={key}/><p>{e.change}</p><button className="tp-btn tp-btn-ghost tp-btn-sm" name="retire" value={retired?"no":"yes"}>{retired?"Restore":"Retire idea"}</button></form>
      })}</section>}
    <p className={styles.note}>Admin only · Reviews cover up to seven days of new activity and stay here for 30 days. EVA receives broad study patterns for one student at a time. Student credits, marks and rankings are unaffected.</p>
  </div>;
}
