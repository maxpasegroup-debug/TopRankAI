export const feedbackCategories = ["FEEDBACK", "BUG_REPORT", "SUGGESTION"] as const;
export const inboxCategories = [...feedbackCategories, "EVA_SUPPORT"] as const;
export type FeedbackCategory = typeof inboxCategories[number];
export type FeedbackMessage = {
  id: string;
  category: FeedbackCategory | null;
  subject: string;
  response: string | null;
  autoReply?: string | null;
  creditsSpent?: number;
  message: string;
  createdAt: string;
  // A team reply is a separate event. Its message and images quote the original.
  replyAt?: string;
  images: { id: string }[];
};
export type FeedbackHistory = { messages: FeedbackMessage[]; hasOlder: boolean };
export const supportLifetime = 7 * 24 * 60 * 60 * 1000;
export function eventId(row: FeedbackMessage) {
  return row.replyAt ? "reply:" + row.id : row.id;
}

export function chronological(a: FeedbackMessage, b: FeedbackMessage) {
  const left = a.replyAt ?? a.createdAt;
  const right = b.replyAt ?? b.createdAt;
  if (left !== right) return left < right ? -1 : 1;
  if (!!a.replyAt !== !!b.replyAt) return a.replyAt ? 1 : -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export function mergeConversation(previous: FeedbackMessage[], incoming: FeedbackMessage[], cutoff?: string) {
  const rows = new Map(previous.map(row => [eventId(row), row]));
  for (const row of incoming) {
    const key = eventId(row);
    const current = rows.get(key);
    rows.set(key, {
      ...row,
      autoReply: row.autoReply ?? current?.autoReply ?? null,
      creditsSpent: row.creditsSpent ?? current?.creditsSpent,
    });
  }
  return [...rows.values()].filter(row => !cutoff || (row.replyAt ?? row.createdAt) >= cutoff)
    .map(row => cutoff && row.createdAt < cutoff ? { ...row, message: "", images: [] } : row)
    .sort(chronological);
}

export const maxFeedbackImages = 3;
export const maxFeedbackImageBytes = 5 * 1024 * 1024;
export const feedbackCopy = {
  EVA_SUPPORT: { label: "Asked through EVA Support", prompt: "Ask EVA Support", thanks: "Your question reached the support team." },
  FEEDBACK: { label: "Feedback", prompt: "What’s working well, or what could feel better?", thanks: "Thank you for your feedback! I’ve shared it with the TopRank team." },
  BUG_REPORT: { label: "Bug report", prompt: "What happened and what did you expect?", thanks: "Thank you for reporting the bug. Our team will look into it." },
  SUGGESTION: { label: "Suggestion", prompt: "What would you like to see on TopRank?", thanks: "Thank you for your suggestion! I’ve passed your idea on to the team." },
} as const;
