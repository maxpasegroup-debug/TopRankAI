export function targetReadiness(date: string | null | undefined,today: string,dailyMinutes: number, papers: number, score: number, coverage: {total:number;completed:number}) {
  if (!date) return "Set your exam date in Dream Book to see the time available for training.";
  const days = Math.round((Date.parse(date.slice(0,10))-Date.parse(today.slice(0,10)))/86400000);
  if (!Number.isFinite(days)) return "Set a valid target date in Dream Book.";
  if (days < 0) return "Your target date has passed. Update it in Dream Book to plan the next sitting.";
  const hours = Math.round(days * dailyMinutes / 60);
  const topics = Math.max(0,coverage.total-coverage.completed);
  const pace = coverage.total && topics && days > 0 ? ` To cover the remaining ${topics} mapped topics, aim for about ${Math.ceil(topics/Math.max(1,days/7))} per week.` : "";
  return (papers ? `Your measured preparation index is ${score}/100. ` : "Your first paper will establish a baseline. ") +
    (days === 0 ? "Your target exam is today. Prioritize reviewing mistakes." : `${days} days remain. At ${dailyMinutes} minutes a day, you have about ${hours} training hours before your target date.`) + pace;
}
