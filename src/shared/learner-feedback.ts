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
  images: { id: string }[];
};
export type FeedbackHistory = { messages: FeedbackMessage[]; hasOlder: boolean };
export const maxFeedbackImages = 3;
export const maxFeedbackImageBytes = 5 * 1024 * 1024;
export const feedbackCopy = {
  EVA_SUPPORT: { label: "Asked through EVA Support", prompt: "Ask EVA Support", thanks: "Your question reached the support team." },
  FEEDBACK: { label: "Feedback", prompt: "What’s working well, or what could feel better?", thanks: "Thank you for your feedback! I’ve shared it with the TopRank team." },
  BUG_REPORT: { label: "Bug report", prompt: "What happened and what did you expect?", thanks: "Thank you for reporting the bug. Our team will look into it." },
  SUGGESTION: { label: "Suggestion", prompt: "What would you like to see on TopRank?", thanks: "Thank you for your suggestion! I’ve passed your idea on to the team." },
} as const;
