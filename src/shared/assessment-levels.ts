import { interview, checkIn, type Tier, type ConversationState } from "./discovery";

export const levels = {
  free:{title:"Basic",aim:"Discover yourself",plan:"Free",dimensions:6,minutes:"10–15 min",days:90,brainDays:null,questions:10},
  standard:{title:"Hybrid",aim:"Understand yourself",plan:"Standard",dimensions:12,minutes:"30–45 min",days:30,brainDays:30,questions:30},
  pro:{title:"Elite Hybrid",aim:"Optimise your performance",plan:"Pro",dimensions:18,minutes:"60–90 min · split sessions",days:15,brainDays:14,questions:50},
} as const;
export const tiers:Tier[]=["free","standard","pro"];
export function covers(level:Tier, needed:Tier){
  return tiers.indexOf(level)>=tiers.indexOf(needed);
}
export function promptsFor(tier:Tier,personal:boolean) {
  if(!personal) return tier==="pro"?checkIn:[];
  return tier==="free"?interview.filter(([key])=>["circumstances","time","challenge","routine","format"].includes(key)):interview;
}
export function unanswered(tier:Tier,personal:boolean,section?:ConversationState) {
  return promptsFor(tier,personal).filter(([k])=>!section?.answers[k] &&
    !(k==="score" && section?.answers.attempt==="First attempt")).map(q=>q[0]);
}

export function answerIndex(answers:number[]) {
  const gap=answers.findIndex(n=>!Number.isInteger(n) || n<0);
  return gap<0?answers.length:gap;
}

export function selectedOption(choice:unknown,count:number) {
  if(typeof choice!=="string" || !/^(0|[1-9]\d*)$/.test(choice)) return null;
  const index=Number(choice);
  return index<count?index:null;
}
