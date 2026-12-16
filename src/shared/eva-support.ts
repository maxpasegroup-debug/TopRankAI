export const supportHandoff = "I’ve shared your question with the TopRank team. Their reply will appear here.";
export const supportPrompts = ["How do credits work?", "Where is my assessment?", "How do I personalise EVA?", "How can I report a problem?"];
export function supportAnswer(message: string) {
  const text = message.toLowerCase().trim();
  if (/\b(credit|credits|wallet|top[ -]?up)\b/.test(text)) return "Open AI Wallet to see your included credits, top-ups and activity costs. You’ll see the price before you prepare a paper. This support chat is free.";
  if (/\b(assessment|diagnostic)\b/.test(text)) return "Open Dream Book and choose My assessment on your exam. The quiz shows which topics to review. Your general and dream assessments are free.";
  if (/\b(personali[sz](e|ation)|preferences|coaching)\b/.test(text)) return "Open your profile to edit Personalise EVA. Your exam targets, past attempts and confidence help EVA tailor your study sessions.";
  if (/\b(report|bug|feedback|suggestion)\b/.test(text)) return "Describe what happened here, or open Feedback in Settings & Help. A team member can reply in the same conversation.";
  if (/\b(subscription|plans?|pricing)\b/.test(text)) return "AI Wallet shows Standard and Pro, the monthly credit options and the full annual price. Open a plan to review its terms before paying.";
  if (/^(hi|hey|hello|hiya|good (morning|afternoon|evening))( eva)?[!.?\s👋😊]*$/u.test(text)) return "Hello, EVA here 😊 How can I help you?";
  return supportHandoff;
}
