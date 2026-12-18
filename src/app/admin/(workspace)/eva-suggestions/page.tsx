import Link from "next/link";
import { Icon } from "@/components/platform/Icon";
import { requireRole } from "@/server/auth/session";
import { prisma } from "@/server/db";
import { reviewWindow, signals, summarySchema, validateIdeas } from "@/server/admin/eva-review";
import { shiftDay } from "@/shared/study-calendar";
import styles from "./review.module.css";

export const metadata = { title: "EVA Suggestions" };
export const dynamic = "force-dynamic";

const format = (day:string) => new Date(day).toLocaleDateString("en-IN",{
  day:"numeric",month:"short",year:"numeric",timeZone:"UTC",
});
const empty:Record<string,[string,string]> = {
  QUEUED:["Review scheduled","EVA will check the last seven complete days of activity."],
  RUNNING:["Review in progress","EVA is checking learning patterns. Refresh in a few minutes."],
  PAUSED:["Review paused","Check the shared AI budget and model routing. EVA will check again in 30 minutes."],
  UNAVAILABLE:["AI unavailable","The AI provider is disabled or unavailable. EVA will check again in 30 minutes."],
  FAILED:["Review incomplete","EVA couldn’t finish this review. The next daily review will run automatically."],
};

export default async function SuggestionsPage({searchParams}:{searchParams:Promise<{day?:string}>}){
  await requireRole(["PLATFORM_ADMIN"]);
  const today=reviewWindow(new Date()).day;
  const requested=(await searchParams).day;
  const days=await prisma.evaSiteReview.findMany({
    where:{day:{lte:today}},select:{day:true},orderBy:{day:"desc"},take:30,
  });
  const day=days.find(row=>row.day===requested)?.day ?? today;
  const review=await prisma.evaSiteReview.findUnique({where:{day}});
  const summary=review?.summary ? summarySchema.parse(review.summary) : null;
  const ready=review?.status==="READY" && summary!==null;
  const ideas=ready ? validateIdeas({suggestions:review.suggestions},summary) : [];
  const status=review?.status ?? "QUEUED";
  const [heading,detail]=ready ? ["No suggestions yet",summary.patterns.length
    ? "EVA reviewed the evidence and found no new changes to recommend."
    : "There wasn’t enough evidence to recommend a change."] : (empty[status] ?? empty.FAILED);
  const history=[today,...days.map(row=>row.day).filter(d=>d!==today)].slice(0,30);
  return <div className={styles.page}>
    <section className={styles.hero}>
      <div className={styles.top}>
        <div>
          <span className={styles.eyebrow}><Icon name="spark" size={16}/> Daily review · {format(day)}</span>
          <h1>Student learning insights</h1>
          <p>{format(shiftDay(day,-7))} – {format(shiftDay(day,-1))} · IST</p>
        </div>
        {history.length>1 && <form className={styles.history} method="get">
          <label>Review date
            <select className="tp-input" defaultValue={day} name="day">
              {history.map(d=><option key={d} value={d}>{d===today?"Today":format(d)}</option>)}
            </select>
          </label>
          <button className="tp-btn tp-btn-ghost">View</button>
        </form>}
      </div>
      {summary && <dl className={styles.stats}>
        <div><dt>Students checked</dt><dd>{summary.students.toLocaleString("en-IN")}</dd></div>
        <div><dt>Active this week</dt><dd>{summary.active.toLocaleString("en-IN")}</dd></div>
        <div><dt>Suggestions</dt><dd>{ready ? ideas.length : "—"}</dd></div>
      </dl>}
    </section>
    {ideas.length ? <>
      <h2>Changes worth testing</h2>
      {ideas.map(idea=>{
        const [label,observation]=signals[idea.signal];
        const count=summary!.patterns.find(p=>p.signal===idea.signal)!.count;
        return <article key={idea.signal} className={styles.idea}>
          <div>
            <span className={styles.tag}>{label}</span>
            <h3>{idea.title}</h3>
            <p>{idea.change}</p>
          </div>
          <aside>
            <h4>What EVA noticed</h4>
            <p><strong>{count===1?"One student":count+" students"}</strong> {count===1 ? observation.replace(/^have /,"has ") : observation}.</p>
            <h4>How to measure it</h4>
            <p>{idea.measure}</p>
          </aside>
        </article>;
      })}
    </> : <section className={styles.empty} role="status">
      <Icon name={ready?"spark":"clock"} size={26}/><h2>{heading}</h2>
      <p>{day!==today && !ready ? "EVA couldn’t complete this day’s review." : detail}</p>
      {["PAUSED","UNAVAILABLE","FAILED"].includes(status) &&
        <Link className="tp-btn tp-btn-ghost" href="/admin/ai">Check AI usage <Icon name="arrow-right" size={16}/></Link>}
    </section>}
    <p className={styles.note}>EVA looks at study habits, exam results, assessments, revision, Brain Studio and support activity. Only grouped patterns reach the AI. Suggestions are for admin review and never change a student’s plan automatically.</p>
  </div>;
}
