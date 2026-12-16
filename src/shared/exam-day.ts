export const experiences = ["Better than expected", "About as expected", "Mixed", "Difficult"] as const;
export const helpfulnessChoices = ["Very helpful", "Somewhat helpful", "I needed more support", "I hardly used EVA"] as const;
export const coachingStyles = ["More worked examples", "Shorter explanations", "More timed practice", "More help with mistakes", "Keep the current approach"] as const;
export type CoachingStyle = typeof coachingStyles[number];
export const coachingTips: Record<CoachingStyle,string> = {
  "Keep the current approach": "Keep your usual study routine and review one answer after your next practice set.",
  "More worked examples": "Start with one worked example, then try a similar question on your own.",
  "Shorter explanations": "Focus on one rule and one example at a time.",
  "More timed practice": "Try a short timed set and review any questions you rushed.",
  "More help with mistakes": "Pick one missed answer and retrace the step that led to it.",
};

const explanationStyles:Record<CoachingStyle,string> = {
  "More worked examples":"Show the intermediate steps in a short worked solution.",
  "Shorter explanations":"Give the essential rule and its application in a few sentences.",
  "More timed practice":"Include an efficient solving route where appropriate.",
  "More help with mistakes":"Explain one likely mistake and how to recognise it.",
  "Keep the current approach":"",
};

export function explanationGuidance(style:CoachingStyle|null, prior:unknown, experience?:string|null, helpfulness?:string|null) {
  const attempt = typeof prior==="object" && prior!==null && "kind" in prior ? prior : null;
  const instructions = [style && explanationStyles[style]];
  if (attempt?.kind==="first") instructions.push("Introduce the concept before applying it.");
  if (attempt?.kind==="returning") instructions.push("Briefly connect the solution to a familiar exam technique.");
  if (experience==="Difficult" || helpfulness==="I needed more support" ||
      (attempt?.kind==="returning" && "experience" in attempt && attempt.experience==="It was difficult")) {
    instructions.push("Explain why the first step works.");
  }
  if (attempt && "confidence" in attempt && attempt.confidence === "Fairly confident")
    instructions.push("Use a short worked example and finish with a quick way to check the answer.");
  if (attempt && "confidence" in attempt) {
    if (attempt.confidence === "Finding my feet") instructions.push("Scaffold unfamiliar ideas with a basic example, then build to the chosen exam level.");
    if (attempt.confidence === "Very confident") instructions.push("Keep the basics brief and focus on reasoning and plausible distractors at the chosen exam level.");
  }
  return instructions.filter(Boolean).join(" ") || undefined;
}

export type ExamDayPrompt = {
  code: string;
  name: string;
  date: string;
  today: string;
  alternatives: { code:string; name:string }[];
};

// Targets already past at launch never had an exam-day conversation scheduled.
const firstCheckInDate = "2026-12-16";

export function isCheckInDue(date:string, today:string, now:Date, previous?:{
  completedAt:Date|null; remindOn:Date|null; remindAfter:Date|null;
}, finishedAtToday?:Date) {
  if (!date || date>today || previous?.completedAt) return false;
  if (previous?.remindAfter) return previous.remindAfter<=now && (!finishedAtToday || previous.remindAfter>finishedAtToday);
  if (previous?.remindOn) return previous.remindOn.toISOString().slice(0,10)<=today && !finishedAtToday;
  return date>=firstCheckInDate && !finishedAtToday;
}
