// Reuse previously supplied preferences when determining which questions remain.
export const interview = [
  ["education", "Where are you in your studies?", "In school", "College or diploma", "Graduate", "Postgraduate", "Another path"],
  ["past", "How did your last academic year feel?", "Strong results", "Mixed results", "I needed more support", "It’s been a while"],
  ["circumstances", "What does a typical day look like?", "School or college", "Working", "Full-time exam preparation", "My schedule varies"],
  ["busy", "When are you usually in class or at work?", "Mornings", "Afternoons", "Evenings", "Most of the day", "It varies"],
  ["time", "How much time can you set aside most days?", "Under 30 minutes", "30–60 minutes", "1–2 hours", "Over 2 hours"],
  ["timing", "When do you learn best?", "Early morning", "Daytime", "Evening", "Late at night", "Short breaks"],
  ["space", "Where do you usually study?", "Quiet room", "Shared space", "Library or coaching centre", "On the move"],
  ["resources", "What can you use to study?", "Books or printed notes", "Online lessons", "Both books and online resources", "Limited access"],
  ["language", "Which language do you prefer for explanations?", "English", "Hindi", "Malayalam", "Tamil", "Telugu", "Kannada", "Bengali", "Another language"],
  ["challenge", "What gets in your way most often?", "Finding uninterrupted time", "Remembering topics later", "Solving within the time limit", "Understanding new concepts"],
  ["routine", "How do you usually practise on your own?", "A daily routine", "A few days each week", "In bursts", "I’m getting started"],
  ["revision", "What happens after you miss a question?", "I retry it later", "I review my notes", "I check the solution", "I usually move on"],
  ["format", "How would you like to work through difficult topics?", "Worked examples", "Short practice sets", "Reviewing explanations"],
  ["priority", "What would you most like to achieve?", "Build strong basics", "Qualify this year", "Improve my score", "Balance study with other commitments"],
] as const;
export const checkIn = [
  ["attempt", "Have you taken this exam before?", "First attempt", "Once", "More than once", "I’ve taken it before"],
  ["score", "Roughly how did you score last time?", "Under 40%", "40–59%", "60–79%", "80% or more", "I don’t know"],
  ["confidence", "How confident do you feel today?", "Finding my feet", "Fairly confident", "Confident", "Very confident"],
  ["support", "What would help most right now?", "A small win", "Less exam pressure", "Help staying focused", "Encouragement after a setback", "A harder challenge", "My current pace is fine"],
  ["motivation", "How is your motivation lately?", "It’s hard to start", "It comes and goes", "I’m ready to practise"],
] as const;
export type Answers = Record<string,string>;
export type Coaching = {
  fingerprint:string; requested:number; insight?:string; priority?:string; model?:string;
};
export type ConversationState = {answers:Answers; completed?:string; position:number};
export type Interview = ConversationState & { coaching?:Record<string,Coaching>; exams: Record<string,ConversationState> };
export function profileOf(raw: unknown): Interview {
  return (raw as Interview | null) ?? {answers:{},position:0,exams:{}};
}
export const activities = {
  initial: "First exam assessment", additional: "First exam assessment", brain: "Brain & study skills",
  weekly: "Mini diagnostic", retention: "Retention check", monthly: "Comprehensive reassessment",
  advanced: "Advanced diagnostic", final: "Final readiness check", correction: "Fresh topic check",
  strategy: "Personalised strategy report", intensive: "Intensive EVA assessment",
} as const;
export type Activity = keyof typeof activities;
export type Tier = "free" | "standard" | "pro";
export const intervals = {brain:1,weekly:7,retention:14,monthly:30,personal:60,advanced:90,final:7,correction:1};
export const draftPrices:Record<Activity,number> = {
  initial:0,additional:5,brain:3,weekly:2,retention:3,monthly:10,advanced:15,final:0,correction:0,strategy:10,intensive:20,
};
export const modelChoices = ["Default", "Exam", "Reviewer", "Rules only"] as const;
export type ModelChoice = typeof modelChoices[number];
export type Policy = {
  enabled:boolean; prices:typeof draftPrices; days:typeof intervals;
  standard:Activity[]; pro:Activity[]; standardModel:ModelChoice; proModel:ModelChoice;
  weights: typeof weights;
};
export const weights = { knowledge:30,accuracy:20,retention:15,speed:10,mocks:15,revision:5,consistency:5 };
export const defaultPolicy:Policy = {enabled:false,prices:draftPrices,days:intervals,
  standard:["initial","correction"],pro:["initial","correction","monthly"],standardModel:"Default",proModel:"Exam",weights};
export function creditQuote(rules:Policy, tier:Tier, activity:Activity) {
  if (!["strategy","intensive"].includes(activity) || !rules.enabled || (tier!=="free" && rules[tier].includes(activity))) return 0;
  return rules.prices[activity];
}
export type Run = {
  activity:Activity; target:number; seconds:number; times:number[]; tier:Tier; cost:number;
  sample?:boolean; date?:string; returnDream?:string; focus?:string; adaptive:boolean; anchors:string[]; version:1;
  reason?:string; plan?:{created:string; steps:string[]; done:number[]; review:string};
  strategy?:{generated:string; tip:string; activity:"strategy"|"intensive";cost:number;model:string};
  snapshot?:{index:number|null;values:Record<keyof typeof weights,number|null>;counts:Record<keyof typeof weights,number>;weights:typeof weights};
};
export const reasons = ["I missed a detail", "The concept is new", "I forgot the method", "Calculation error", "I guessed", "I ran out of time", "I’m not sure"];
export function runOf(row?:{discovery:unknown} | null) { return (row?.discovery as Run | null) ?? null; }
export const dayMs = 86400000;
export const asDay = (date: Date) => date.toISOString().slice(0,10);
export const plusDays = (day:string,n:number) => asDay(new Date(Date.parse(day+"T00:00Z")+n*dayMs));
