import {shiftDay} from "./study-calendar";
export const reflections=["I misunderstood the concept","I ran short of time","I misread the question","I guessed","I’m unsure"] as const;
export const phases=[
  [1,"Exam day preparation","Keep the session short. Check logistics, review familiar ideas and leave time for rest."],
  [7,"Final revision","Start with due recall, then revisit recurring errors. Keep new material light."],
  [15,"Final performance optimisation","Practise question selection under time pressure. Review any avoidable losses."],
  [30,"Exam readiness","Alternate a timed paper with a day for corrections and recall."],
  [60,"Intensive development","Work through weak topics and compare performance on similar sets."],
  [90,"Strategic preparation","Check subject coverage and schedule a weekly timed set."],
] as const;

export function phaseFor(days:number|null){
  return phases.find(([limit])=>days!==null && days>=0 && days<=limit) ??
    [null,days!==null && days<0 ? "Review your target date":"Build foundations","Start with a diagnostic and choose one concept to work on this week."] as const;
}

export function nextRecall(day:string,stage:number,correct:boolean,intervals:number[]){
  if(!correct)return shiftDay(day,1);
  if(stage>=intervals.length)return null;
  return shiftDay(day,Math.max(1,intervals[stage]-(intervals[stage-1]??0)));
}
export function difficulty(level:string,answers:boolean[]){
  const levels=["BEGINNER","INTERMEDIATE","ADVANCED","EXTREME"];
  let index=Math.max(0,levels.indexOf(level));
  const recent=answers.slice(0,5);
  if(recent.length===5 && recent.every(Boolean))index++;
  if(recent.length>=3 && !recent.slice(0,3).some(Boolean))index--;
  return levels[Math.min(3,Math.max(0,index))];
}

export type Weakness={key:string;subject:string;topic:string;sourceId:string;at:number;skipped:boolean;explanation:string;stem:string};
type Outcome={concept:string;sourceId:string;issuedAt:Date;stage:number;correct:boolean|null;dueDay:string|null;submittedAt:Date|null};
export function priorities(mistakes:Weakness[],history:Outcome[],day:string){
  const byConcept=new Map<string,Weakness[]>();
  for(const miss of [...mistakes].sort((a,b)=>b.at-a.at)){
    const list=byConcept.get(miss.key)??[];
    list.push(miss);
    byConcept.set(miss.key,list);
  }
  const topics=Array.from(byConcept.values()).map(group=>{
    const current=group[0], rows=history.filter(h=>h.concept===current.key);
    const last=rows.find(r=>r.submittedAt && +r.submittedAt>=current.at);
    const pending=rows.find(r=>r.correct===null && +r.issuedAt>=current.at);
    const due=last?.dueDay??null;
    const stage=last?.correct?last.stage+1:0;
    const status=pending?"Check in progress":!last?"Correction pending":!last.correct?"Further practice needed":
      !last.stage?"Immediate check passed":"Delayed recall passed";
    return {...current,misses:group.length,stage,due,status,ready:!!pending || !last || (!!due && due<=day),
      priority:(pending?100:0)+(last&&due&&due<=day?20:0)+Math.min(group.length,10)};
  });
  return topics.sort((a,b)=>Number(b.ready)-Number(a.ready)||b.priority-a.priority||b.at-a.at);
}

export function trainingBlocks(minutes:number,days:number|null,hasWork:boolean,diagnosed:boolean,paperMinutes:number,weakness?:string){
  const list:{title:string;minutes:number;href:string}[]=[];
  let remaining=days!==null && days>=0 && days<=1?Math.min(minutes,20):minutes;
  function add(title:string,n:number,href:string){
    if(remaining<=0)return;
    const time=Math.min(remaining,n);
    list.push({title,minutes:time,href});remaining-=time;
  }
  if(!diagnosed)add("Begin or resume My Assessment",15,"/app/assessment");
  if(hasWork)add("Review and retest "+(weakness||"a missed concept"),15,"#correction");
  if(days!==null && days>=0 && days<=1){
    add("Review familiar notes and finish early",10,"/app/notes");
    return list;
  }
  if(paperMinutes>0 && remaining>=paperMinutes+5)add("Timed practice paper",paperMinutes,"/app/training");
  else if(remaining>=10)add(weakness?"Practise "+weakness:"Choose a short practice set",20,"/app/training");
  if(remaining>=10)add("Review mistakes and record one correction",10,"/app/notes");
  if(remaining>=5)add("Take a short attention break",5,"/app/brain");
  add("Check progress and prepare tomorrow’s goal",5,"/app/evolution");
  return list;
}
