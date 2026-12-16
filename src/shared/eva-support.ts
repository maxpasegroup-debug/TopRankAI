import { activityPrices } from "./activity-prices";
import { gameBundlePrice } from "./skill-catalogue";
import { trainingPlans } from "./training-wallet";

export const supportPrompts = [
  "How do credits work?",
  "Where is my assessment?",
  "How do I personalise EVA?",
  "How can I report a problem?",
];

export const teamFollowUp = "I’ve sent this to the TopRank team. They’ll reply here.";
export const supportHandoff = "Sorry, I don’t have a reliable answer for that yet. " + teamFollowUp;
export const supportCorrection = "Sorry, I misunderstood. Thanks for letting me know. " + teamFollowUp;

export const supportFacts = {
  credits: `Open AI Wallet to check your balance or top up credits. EVA Support costs ${activityPrices.eva} credit per AI reply on Standard and Pro. Preset answers and team replies are free.`,
  assessment: "Open Dream Book and choose My assessment on your exam. Your general and dream assessments are free.",
  personalize: "On Standard or Pro, open your profile and choose Personalize EVA. Update your exam targets, experience and confidence so I can tailor your practice.",
  feedback: "Tell me what happened here, or open Feedback in Settings & Help to send a report or suggestion. The team can reply where you sent it.",
  plans: "Open AI Wallet to compare Standard and Pro. Switch between monthly and annual billing to see the full price and included credits.",
  pro: "Pro includes " + trainingPlans.PRO_MONTHLY.credits + " credits a month, four exam streak freezes per month and a four-week accuracy trend. It includes all Standard features, including 24/7 EVA AI support.",
  standard: "Standard starts at " + trainingPlans.STANDARD_MONTHLY.credits + " credits a month. Choose a bundle in AI Wallet for daily papers, study chat, personalised practice and 24/7 EVA AI support.",
  dream: "Open Dream Book and select Add a dream. Pick your exam and set your target date.",
  account: "If you forgot your password, choose “Forgot your password?” on the sign-in page. Never share your password or verification code in this chat.",
  training: "Choose your exam in Dream Book and select Start training to open the Training Arena. Guide-only exams don’t have practice papers.",
  schedule: "Open Dream Book, tap the three dots on your exam and choose Edit dream to change your target date, difficulty or daily schedule.",
  games: `Standard and Pro include Brain Studio with 16 regular games. Pro members can unlock 20 more games for ${gameBundlePrice} credits once. Each play or retry costs ${activityPrices.game} credit. Unlocking and playing the first round costs ${gameBundlePrice + activityPrices.game} credits total. Collection games require active Pro.`,
  audio: `The Brain Audio Library requires Pro. A one-month pass costs ${activityPrices.audioMonth} credits when recordings are available. The welcome audio in Guide is separate and free.`,
  results: "Open My Evolution to see your progress. Choose Review latest exam to go back over your answers.",
  study: "I’m EVA Support. I can help you use TopRank. For study questions, select Talk to EVA on a paid plan. Study replies cost one credit each.",
  tools: "With Standard or Pro, tap the paperclip here to attach a screenshot or the microphone to dictate. In study chat, the paperclip accepts a short .txt note.",
};

const shortcuts = new Map(Object.entries({
  u: "you", ur: "your", r: "are", wht: "what", wat: "what", wut: "what", wdym: "what do you mean",
  y: "why", nt: "not", wrng: "wrong", sayin: "saying", pls: "please", plz: "please",
  thx: "thanks", ty: "thanks", tnx: "thanks", thanx: "thanks", thnx: "thanks", creds: "credits",
  hlp: "help", sub: "subscription", prc: "price", gm: "good morning", gn: "good night",
}));

// A single insertion, deletion, substitution or neighbouring letter swap.
// Only correct longer help terms. Guessing short words can turn "name" into "game".
const keywords = [
  "credits", "credit", "wallet", "assessment", "assessments", "diagnostic", "personalize",
  "personalise", "personalization", "personalisation", "preferences", "coaching", "report",
  "feedback", "suggestion", "subscription", "pricing", "standard", "training", "schedule",
  "correct", "incorrect", "wrong", "saying", "answer", "talking", "support", "understand",
  "results", "review", "screenshot", "microphone", "upload", "collection",
];
function closeWord(word: string, key: string) {
  if (Math.abs(word.length - key.length) > 1) return false;
  let i = 0;
  while (i < word.length && word[i] === key[i]) i++;
  if (word.length !== key.length) {
    const [longer, shorter] = word.length > key.length ? [word, key] : [key, word];
    return longer.slice(i + 1) === shorter.slice(i);
  }
  return word.slice(i + 1) === key.slice(i + 1) ||
    (word[i] === key[i + 1] && word[i + 1] === key[i] && word.slice(i + 2) === key.slice(i + 2));
}

function normalizeWord(word: string) {
  const shortcut = shortcuts.get(word);
  if (shortcut) return shortcut;
  if (/^(?:h+i+|h+e+y+a*|h+e*l+o+|h+y+|hiya+|helo+|hai+|yo+|sup+)$/.test(word)) return "hello";
  if (/^(?:om+g+|wt+f+)$/.test(word)) return word.startsWith("o") ? "omg" : "wtf";
  if (/^(?:thanks+|thankyou+)$/.test(word)) return "thanks";
  if (word.length < 5 || word.length > 16 || !/^[a-z]+$/.test(word) || keywords.includes(word)) return word;
  return keywords.find((key) => closeWord(word, key)) ?? word;
}

const corrections = [
  /\b(what (are )?you (saying|talking|on about)|what do you mean|what was that)\b/,
  /\b(not|isnt) (quite |even )?(right|true|correct|helpful|what i (asked|meant|wanted))\b/,
  /\b(incorrect|wrong|false|nonsense|useless|stop repeating|you misunderstood)\b/,
  /\b(makes? no sense|doesnt make sense|i (dont|didnt) understand (you|that))\b/,
  /\b((didnt|did not) (help|work)|doesnt work|not working)\b/,
  /^(?:eva )?(?:wtf|wth)(?: eva| is (?:this|that))?$/,
];

export function supportAnswer(message: string) {
  const words = message.normalize("NFKC").toLowerCase().replace(/['’]/g, "")
    .replace(/([a-z])\1{2,}/g, "$1$1").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const text = words.map(normalizeWord).join(" ");
  if (!text && /👋/.test(message)) return "Hello, EVA here 😊 How can I help you?";

  // A learner reviewing wrong answers is asking about the exam, not correcting EVA.
  const review = /\b(review|see|check|find|show|explain)\b.*\b(wrong|incorrect) (answers?|questions?)\b/.test(text);
  if (!review && corrections.some((pattern) => pattern.test(text))) return supportCorrection;
  if (/\b(human|agent|talk to (the )?team|real person|someone from support)\b/.test(text)) return teamFollowUp;
  if (/\b(refunds?|charged|deducted|debited|missing|payment failed|paid twice|cant (log in|pay)|locked out|not credited|not received|didnt (get|receive)|havent received|hasnt arrived)\b/.test(text)) return supportHandoff;

  if (/\b(forgot|reset|recover|change) (?:my |the )?password\b/.test(text)) return supportFacts.account;
  if (/\b(report|bugs?|feedback|suggestions?|complaint)\b/.test(text)) return supportFacts.feedback;
  if (/\b(personali[sz](e|ation)|preferences|coaching)\b/.test(text)) return supportFacts.personalize;
  if (/\b(assessments?|diagnostic)\b/.test(text)) return supportFacts.assessment;
  if (/\b(screenshot|attach(ment)?|microphone|mic|upload|dictation|voice)\b/.test(text)) return supportFacts.tools;
  if (/\b(?:add|create|new) (?:a |another )?(?:dream|exam)\b/.test(text)) return supportFacts.dream;
  if (/\b(target|schedule|timing|edit dream|exam date|exam time|papers per day|difficulty)\b/.test(text)) return supportFacts.schedule;
  if (/\b(audio|recordings?|listening pass)\b/.test(text)) return supportFacts.audio;
  if (/\b(games?|brain studio|sudoku|collection|retry|retries|replay)\b/.test(text)) return supportFacts.games;
  if (review || /\b(results?|scores?|marks|progress|review|evolution)\b/.test(text)) return supportFacts.results;
  if (/\b(training|mock|practice|papers?|dream book)\b/.test(text)) return supportFacts.training;
  if (/\bpro\b/.test(text) && !/\bstandard\b/.test(text)) return supportFacts.pro;
  if (/\bstandard\b/.test(text) && !/\bpro\b/.test(text)) return supportFacts.standard;
  if (/\b(subscriptions?|membership|plans?|pricing|prices?|upgrade|standard|pro|annual|monthly)\b/.test(text)) return supportFacts.plans;
  if (/\b(credits?|wallet|top ?up|balance|support (cost|free|price))\b/.test(text)) return supportFacts.credits;
  if (/\b(who are you|what (can|do) you do|study eva|talk to eva|ask eva)\b/.test(text)) return supportFacts.study;

  if (/^(?:eva )?(?:hello|good (?:morning|afternoon|evening))(?: (?:there|eva|bro|friend|hello))*$/.test(text))
    return "Hello, EVA here 😊 How can I help you?";
  const chat = text.replace(/^(?:hello |eva )+/, "").replace(/ (?:eva|please)$/, "");
  if (/^(how are you|how are you doing|whats up|hru)$/.test(chat)) return "I’m here and ready to help 😊 What’s on your mind?";
  if (/^(thanks|thank you)( so much| a lot)?$/.test(chat)) return "You’re welcome 😊 I’m here if you need anything else.";
  if (/^(bye+|goodbye|good night)$/.test(chat)) return "See you soon 👋 Good luck with your preparation!";
  if (/^(help|support|i need (help|support)|can you help( me)?|please help( me)?)$/.test(chat)) return "Of course 😊 Are you asking about credits, a plan, an assessment or something else?";
  if (chat === "omg") return "Oh! What happened? Tell me a little more so I can help.";
  return supportHandoff;
}
