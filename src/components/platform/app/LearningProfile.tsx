import Link from "next/link";
import { prisma } from "@/server/db";
import { checkHref, resultOf } from "@/server/platform/learning-check";
import { formatDate } from "@/server/platform/utils";

export async function LearningProfile({userId,scope}:{userId:string;scope:string}) {
  const where={userId,scope,submittedAt:{not:null}};
  const [baseline,recent]=await Promise.all([
    prisma.learningCheck.findFirst({where:{...where,kind:"BASELINE"},orderBy:{startedAt:"asc"}}),
    prisma.learningCheck.findMany({where,orderBy:{startedAt:"desc"},take:8}),
  ]);
  const first=resultOf(baseline);
  const current=resultOf(recent[0]);
  const comparable=recent.map(resultOf).find(r=>r?.comparison)?.comparison;
  return <section className="studio-panel evo-more"><h2>My assessment progress</h2>
    {first ? <p>On {formatDate(baseline?.submittedAt)}, you answered {first.correct} of {first.total} correctly on your first diagnostic.</p> :
      <p>Complete a diagnostic to record your starting point for this dream.</p>}
    {!!current && <div><h3>Subject results</h3><ul>{current.subjects.map(s=>{
      const initial=first?.subjects.find(b=>b.name===s.name);
      return <li key={s.name}><strong>{s.name}</strong> · {initial && baseline?.id !== recent[0]?.id ? `Starting diagnostic ${initial.correct}/${initial.total} · latest check ` : "Latest check "}{s.correct}/{s.total} correct</li>;
    })}</ul></div>}
    {comparable && <p><strong>{comparable.name}</strong> · {comparable.previousCorrect}/{comparable.previousTotal} before review and {comparable.correct}/{comparable.total} on a later set of fresh questions.</p>}
    {current?.focus && <p>EVA recommends reviewing {current.focus} next.</p>}
    <Link className="studio-action" href={checkHref(scope)}>Open my assessment history</Link>
  </section>;
}
