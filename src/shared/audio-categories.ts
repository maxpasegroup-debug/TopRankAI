export const audioCategories = [
  ["focus", "Focus & Concentration", "#12415c","#34b1af","#ffdf88"],
  ["memory", "Memory & Retention", "#43336d","#9d76d3","#ffd3a0"],
  ["learning", "Learning Techniques", "#96384d","#ed8e65","#ffe1a9"],
  ["habit", "Discipline & Habit Building", "#194f49","#50aa84","#ffe295"],
  ["confidence", "Confidence & Mindset", "#6f2456","#db7390","#ffd595"],
  ["stress", "Stress & Emotional Management", "#2a4879","#6ba6c4","#c2ffed"],
  ["logic", "Logical & Analytical Thinking", "#283761","#707cdd","#8effd5"],
  ["time", "Time Management & Productivity", "#873f25","#e6a64d","#fff1b6"],
  ["exam", "Examination Strategies", "#174856","#4b9098","#ffc1a7"],
  ["motivation", "Motivation & Resilience", "#722543","#e86950","#ffde7b"],
  ["sleep", "Sleep, Rest & Recovery", "#181e50","#6661b1","#fff1ad"],
  ["growth", "Goal Setting & Personal Growth", "#305234","#85af5c","#ffdb99"],
] as const;
export const categoryTitles = audioCategories.map(c=>c[1]);
const aliases=[/focus|concentrat|attention/i,/memory|retention|recall/i,/learn|stud(y|ies)/i,/habit|discipline/i,/confidence|mindset/i,/stress|emotion|calm|relax/i,/logic|analyt|reason/i,/time|productivity/i,/exam|strateg/i,/motiv|resilien/i,/sleep|rest|recover/i,/goal|growth/i];
export function recordingCategory(topic:string):typeof audioCategories[number][0] | 'other'{
  const exact=audioCategories.find(c=>c[1]===topic || c[0]===topic);
  if(exact) return exact[0];
  return audioCategories[aliases.findIndex(pattern=>pattern.test(topic))]?.[0] ?? "other";
}
