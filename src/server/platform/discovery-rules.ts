import { levels } from "@/shared/assessment-levels";
import type { CheckItem } from "./learning-check";
import { activities, dayMs, plusDays, type Policy, type Tier, type Activity, type Run } from "@/shared/discovery";

export function brainRound(seed:number, harder:boolean):CheckItem[] {
  const random = (n:number) => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296)*n);
  };
  function shuffle<T>(array:T[]) {
    for(let i=array.length-1;i>0;i--) {
      const j=random(i+1);
      [array[i],array[j]]=[array[j],array[i]];
    }
    return array;
  }
  const animals=shuffle(["🦉","🐝","🐸","🐳","🦊","🐢","🐶","🐰","🐧","🦋"]);
  const line=animals.slice(0,harder?6:4);
  const row=shuffle(Array.from({length:harder?24:16},(_,i)=>i));
  const count=3+random(4);
  const cells=row.map(n=>n<count?"◆":"◇");
  const start=2+random(8), step=2+random(harder?7:3), end=start+step*4;
  const number=String(10000+random(90000)).slice(0,harder?5:3);
  const reversed=number.split("").reverse().join("");
  const task=(id:string,subject:string,stem:string,correct:string,choices:string[],explanation:string,preview?:string):CheckItem=>{
    const options=shuffle(choices);
    return {id,subject,topic:subject,difficulty:harder?"HARD":"MEDIUM",stem,key:options.indexOf(correct),options,explanation,...(preview?{preview}:{})};
  };
  const at=1+random(line.length-2);
  return [
    task("visual","Visual recall","Which animal was second? Remember the last one for later.",line[1],[line[1],line[0],line[2],animals[7]],"The row was "+line.join(" "),line.join(" ")),
    task("scan","Attention","How many solid diamonds (◆) can you find?\n"+cells.map((s,i)=>s+((i+1)%4?"  ":"\n")).join(""),String(count),["3","4","5","6"],"Count only the filled diamonds, one row at a time."),
    task("sequence","Pattern reasoning","Which number comes next?\n"+[start,start+step,start+step*2,start+step*3,"?"].join("   "),String(end),[end,end+1,end-1,end+step].map(String),"Add "+step+" at each step."),
    task("working","Working memory","Which sequence is the one you saw in reverse?",reversed,[0,1,3,5].map(k=>String((Number(reversed)+k)%(10**number.length)).padStart(number.length,"0")),"Read "+number+" from right to left.",number.split("").join("  ")),
    task("delayed","Delayed recall","Think back to the first row. Which animal came last?",line.at(-1)!,[line.at(-1)!,line[0],line[at],animals[8]],"The original order was "+line.join(" ")),
  ];
}

// Cognitive exercises are reported separately from academic marks.
export function skillsRound(seed:number,tier:Tier,hard:boolean) {
  const games=brainRound(seed,hard || tier==="pro");
  const n=4+Math.abs(seed%9), a=n+2, b=n*2;
  const offset=Math.abs(seed%4);
  function exercise(id:string,subject:string,stem:string,choices:string[],explanation:string):CheckItem {
    const key=(offset+id.charCodeAt(0))%4;
    const options=choices.map((_,i)=>choices[(i+4-key)%4]);
    return {id,subject,stem,topic:subject,options,key,explanation,difficulty:tier==="pro"?"HARD":"MEDIUM"};
  }
  const numbers=(v:number)=>[v,v-1,v+2,v+1].map(String);
  const exercises=[
    exercise("logic","Logical reasoning","Mira finishes before Arun. Nila finishes after Arun. Who finishes second if only these three race?",["Arun","Mira","Nila","It depends"],"The only possible order is Mira, Arun, Nila."),
    exercise("ratio","Numerical ability","A box has "+n+" red pens and twice as many blue pens. How many pens are there in total?",numbers(n*3),"Add "+n+" red and "+b+" blue pens."),
    exercise("deduce","Logical reasoning","All runners in a club train on Fridays. Some swimmers are runners in this club. Which must be true?",["Some swimmers train on Fridays","All swimmers run","Every runner swims","No swimmer trains on Fridays"],"The swimmers who are club runners train on Fridays."),
    exercise("sum","Numerical ability","A "+(a*5)+"-minute lesson is split into five equal parts. How long are two parts in minutes?",numbers(a*2),"Each part lasts "+a+" minutes. Multiply by two."),
    exercise("change","Numerical ability","You spend a quarter of ₹"+(n*20)+". How many rupees remain?",numbers(n*15),"Three quarters remain. Multiply "+(n*5)+" by three."),
  ];
  if(tier==="free") return [games[0],games[1],...exercises,games[4]];
  const advanced=tier==="pro";
  return [...games.slice(0,4),exercises[4],
    exercise("reading","Reading comprehension","A library lends books for "+a+" days. It grants one extension of "+n+" days only if nobody else has reserved the book. Jo’s book is reserved. How many days may Jo keep it in total?",numbers(a),"The reservation rules out an extension."),
    exercise("analysis","Analytical thinking",advanced?
      "A train travels "+(a*3)+" km in 3 hours, then "+(n*2)+" km in 2 hours. How far short of "+(a*5)+" km is it?":
      "A timetable has "+a+" lessons of "+n+" minutes each. One is cancelled. How many minutes of lessons remain?",
      numbers(advanced?4:(a-1)*n),advanced?"The second leg loses 2 km per hour for two hours.":"Multiply the remaining "+(a-1)+" lessons by "+n+"."),
    games[4]];
}

// Pick from the unused tail only. The first anchor block stays in its original order.
export function adapt(items:CheckItem[], answers:number[], run:Run) {
  const index=answers.length;
  if (!run.adaptive || index>=run.target || index<run.anchors.length || !index) return;
  const last=items[index-1], correct=last.key===answers[index-1];
  const recent=answers.slice(-3).filter((answer,i,a)=>items[index-a.length+i].key===answer).length;
  const slow=run.times[index-1]>run.seconds*1.25;
  const fast=run.times[index-1]<run.seconds*.25;
  const difficulty=!correct && (recent<2 || fast) ? "EASY" : correct && recent===3 && !slow ? "HARD" : last.difficulty;
  const misses=items.slice(0,index).filter((q,i)=>q.topic===last.topic && answers[i]!==q.key).length;
  const probe=(!correct || slow) && misses<3 && items[index-2]?.topic!==last.topic;
  const counts=new Map<string,number>();
  for(const item of items.slice(0,index)) counts.set(item.subject,(counts.get(item.subject)??0)+1);
  let best=index, score=-Infinity;
  for(let i=index;i<items.length;i++){
    const q=items[i];
    const value=(probe && q.topic===last.topic ? 10 : 0)+(q.difficulty===difficulty?3:0) -
      (counts.get(q.subject)??0) + (run.focus===q.topic ? 2 : 0);
    if(value>score){score=value;best=i;}
  }
  [items[index],items[best]]=[items[best],items[index]];
}

export type RecordDate={activity:Activity; day:string; target?:string; focus?:string; reviewed?:string};
type DueInput={tier?:Tier;history:RecordDate[];today:string;target?:string;other:boolean;papers:{day:string;accuracy:number}[];rules:Policy};
export function recommend({history,today,target,other,papers,rules,tier}:DueInput) {
  const first=history.at(-1),last=history[0], days=rules.days;
  const due=(activity:Activity,day:string,reason:string)=>({activity,day,reason,title:activities[activity]});
  if(!first) return due(other?"additional":"initial",today,"Establish a baseline for this exam.");
  const lastOf=(a:Activity)=>history.find(h=>h.activity===a)?.day??first.day;
  if(tier==="free") return due("monthly",plusDays(last.day,levels.free.days),"Refresh your starting point with a new sample.");
  const options=[
    due("weekly",plusDays([lastOf("weekly"),lastOf("monthly"),lastOf("advanced"),papers[0]?.day??""].sort().at(-1)!,days.weekly),"Check recent practice with a short sample."),
    due("retention",plusDays(tier?[lastOf("retention"),lastOf("monthly")].sort().at(-1)!:lastOf("retention"),days.retention),"Check what you remember using new questions."),
    due("monthly",plusDays([lastOf("monthly"),lastOf("advanced")].sort().at(-1)!,days.monthly),"Compare coverage across subjects."),
  ];
  if(!tier) options.push(due("advanced",plusDays(lastOf("advanced"),days.advanced),"Review timing and question selection."));
  if(last.focus && last.reviewed) options.push(due("correction",plusDays(last.reviewed,days.correction),"Check "+last.focus+" after your review."));
  const changed=last.target && target && target!==last.target;
  const decline=papers.length>=3 && papers[0].accuracy<papers[1].accuracy && papers[1].accuracy<papers[2].accuracy;
  const gap=papers[0] && Date.parse(today)-Date.parse(papers[0].day)>=14*dayMs;
  const strong=papers.length>=3 && papers.slice(0,3).every(p=>p.accuracy>=85);
  const repeated=last.focus && history[1]?.focus===last.focus;
  if(!tier && (changed || ((decline||gap||strong) && papers[0].day>last.day) || (repeated && last.reviewed))) {
    options.push(due(strong?"advanced":"weekly",plusDays(last.day,1),changed?"Your target date changed.":repeated?"This topic came up again.":decline?"Accuracy fell on three recent papers.":gap?"Ease back into practice after a break.":"Try a more challenging set after three strong papers."));
  }
  if(target && !history.some(h=>h.activity==="final" && h.target===target)) {
    const final=due("final",plusDays(target,-days.final),"Review exam strategy before your target date.");
    if(final.day<=today && target>=today && last.day<today) return final;
    options.push(final);
  }
  const order:Activity[]=["advanced","monthly","correction","retention","weekly","final"];
  const ready=options.filter(o=>o.day<=today).sort((a,b)=>order.indexOf(a.activity)-order.indexOf(b.activity));
  const chosen=ready[0]??options.sort((a,b)=>a.day.localeCompare(b.day))[0];
  return {...chosen, day:[chosen.day,plusDays(last.day,1)].sort().at(-1)!};
}
