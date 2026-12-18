// Only aggregated exam evidence is needed for coaching. Rows arrive newest first.
type Paper = { topicBreakdown: unknown; correctCount: number; incorrectCount: number; unansweredCount: number; timeTakenSeconds: number };
type Topic = { title:string; missed:number; skipped:number; papers:number; correct:number };

export function apexReview(rows: Paper[]) {
  const papers = rows.slice(0, 6);
  const topics = new Map<string, Topic>();
  const trend = papers.map(paper => {
    if (paper.topicBreakdown && typeof paper.topicBreakdown === "object" && !Array.isArray(paper.topicBreakdown)) {
      for (const [title, raw] of Object.entries(paper.topicBreakdown)) {
        if (!raw || typeof raw !== "object" || !title.trim() || title.trim() === "Unmapped topic") continue;
        const { correct, incorrect, unanswered = 0 } = raw;
        if (![correct, incorrect, unanswered].every(v => Number.isSafeInteger(v) && v >= 0)) continue;
        const item = topics.get(title) || { title, missed:0, skipped:0, papers:0, correct:0 };
        item.papers += Number(incorrect > 0);
        item.missed += incorrect;
        item.skipped += unanswered;
        item.correct += correct;
        topics.set(title, item);
      }
    }
    const tried = paper.correctCount + paper.incorrectCount;
    return { accuracy: tried ? Math.round(100 * paper.correctCount / tried) : null,
      skipped: paper.unansweredCount, secondsPerAttempt: tried ? Math.round(paper.timeTakenSeconds / tried) : null };
  });
  const priorities = [...topics.values()].filter(t => t.missed > 0)
    .sort((a,b) => b.papers-a.papers || b.missed-a.missed || a.correct-b.correct || a.title.localeCompare(b.title))
    .slice(0,3);
  return { newestFirst: trend, priorities };
}

// Reviews are newest first. Only the latest result for each concept can affect scheduling.
export function dueRecallTopics(rows:{concept:string;dueDay:string|null;title:string}[],day:string){
  const handled=new Set<string>(),due=new Set<string>();
  for(const row of rows){
    if(handled.has(row.concept))continue;
    handled.add(row.concept);
    if(row.title && row.dueDay && row.dueDay<=day)due.add(row.title);
  }
  return [...due].slice(0,3);
}

// A learner's weak topic may only move ahead inside a matching official section.
export function apexTopic(titles: string[], priorities: Topic[], batch: number, diagnostic?: string, recall:string[]=[]) {
  if (batch > 1) return undefined;
  const allowed = new Map(titles.map(t => [t.trim().toLowerCase(), t]));
  const focus = [...recall,...priorities.filter(t=>t.papers>=2).map(t=>t.title), diagnostic, ...priorities.map(t=>t.title)];
  const matches = focus.map(t => t && allowed.get(t.trim().toLowerCase())).filter(Boolean);
  return [...new Set(matches)][batch];
}
