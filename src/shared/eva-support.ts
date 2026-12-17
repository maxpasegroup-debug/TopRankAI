import { directoryRecords } from "@/data/exam-directory";
import { homeFaq, questions } from "./home-questions";
import { brainGames } from "./brain-games";
import { activityPrices } from "./activity-prices";
import { gameBundlePrice } from "./skill-catalogue";
import { trainingPlans, membershipQuote, packs } from "./training-wallet";

export const teamFollowUp = "I’ve sent this to the TopRank team. They’ll reply here.";
export const supportHandoff = "Sorry, I don’t have a reliable answer for that yet. " + teamFollowUp;
export const supportCorrection = "Sorry, I misunderstood. Thanks for letting me know. " + teamFollowUp;

const planPrice = (plan: keyof typeof trainingPlans) => {
  const monthly = trainingPlans[plan];
  const annual = membershipQuote(plan, monthly.credits, 12);
  return "₹" + monthly.rupees.toLocaleString("en-IN") + "/month or ₹" + annual.rupees.toLocaleString("en-IN") + "/year";
};

export const supportFacts = {
  signup: "Select Create your account and follow the prompts to verify your email. " + homeFaq.signup.a,
  signIn: "Select Sign in and enter the email address you registered with. Use Forgot your password? if you need a reset. Keep your password and codes private.",
  verification: "Open the verification email from TopRank AI and follow its instructions. Check your spam folder and the email address you entered if you can’t find it. Never send a verification code here.",
  multiple: "Yes, you can prepare for multiple exams. Choose Add a dream in Dream Book for each one and set its own target date, level and study schedule.",
  coverage: homeFaq.coverage.a,
  scoring: homeFaq.scoring.a,
  waiting: "Allow about five minutes for EVA to prepare a paper. It can take longer. Check Training Arena for its status or watch for the ready notification. You don’t need to start another paper.",
  mobile: "Yes 😊 Open toprankai.online in your phone’s browser and sign in with the same account. You can practise papers, ask EVA and check your progress there. No download needed.",
  desktop: "Yes. Open toprankai.online in a browser on your computer and sign in with the same account to continue studying.",
  install: "Check Settings & Help for Install TopRank AI on supported devices. On iPhone or iPad, open the site in Safari and choose Share → Add to Home Screen.",
  expiry: "Monthly credits are used first and expire at the end of each allowance month. Top-up credits stay in your wallet until you use them.",
  topup: "With an active plan, open AI Wallet → Top up. Choose " + packs.map(pack => pack.credits + " credits for ₹" + pack.rupees.toLocaleString("en-IN")).join(", ") + " or combine packs. You’ll see the total before you pay.",
  workload: "I suggest 1 daily paper for Beginner, 2 for Intermediate, 3 for Advanced or 4 for Extreme. You can change the count in Dream Book → Edit dream and study plan. Each paper uses credits.",
  credits: `Open AI Wallet to check your balance or top up credits. EVA Support costs ${activityPrices.eva} credit per AI reply on Standard and Pro. Preset answers and team replies are free.`,
  assessment: "Open My World → My Assessment. EVA reuses saved answers. Every question is required, and you can pause and resume. Basic is free. Standard includes Hybrid and Pro includes Elite Hybrid. For another exam, open Dream Book and choose My assessment on its card.",
  personalize: "Open Profile → Personalize EVA → Edit my preferences. I use your assessment answers and results to tailor your practice. Edit exam schedules in Dream Book.",
  feedback: "Tell me what happened here, or open Feedback in Settings & Help to send a report or suggestion. The team can reply where you sent it.",
  plans: "Open AI Wallet to compare Standard and Pro. Standard members can change the monthly allowance at renewal. For extra credits now, choose Top up.",
  pro: "Pro costs " + planPrice("PRO_MONTHLY") + " with " + trainingPlans.PRO_MONTHLY.credits + " credits each month. You get Standard features, EVA Apex coaching and Elite Hybrid Assessment, four monthly streak freezes and four-week trends. The extra game collection and audio pass cost credits separately.",
  standard: "Standard starts at " + planPrice("STANDARD_MONTHLY") + " with " + trainingPlans.STANDARD_MONTHLY.credits + " monthly credits. Choose a bundle in AI Wallet for EVA Focus, Hybrid Assessment, daily papers and 24/7 EVA AI support.",
  about: "TopRank AI helps you prepare for competitive exams. Choose an exam in Dream Book, take a free assessment, then practise with timed papers, ask EVA about mistakes and track your marks in My Evolution.",
  world: "My World is your dashboard. Start My Assessment there or open Dream Book to pick an exam. Your next mission and recent progress appear here too.",
  dream: "Go to Dream Book → Add a dream. Choose your exam, give your dream a name and pick a target date at least 7 days away. Set your level and schedule, then tap Save dream. Repeat for another exam.",
  switchDream: "In Dream Book, open the three dots on the exam you want to focus on and choose Make current dream.",
  removeDream: "Open Dream Book, tap the three dots on that exam and choose Remove dream. Check the confirmation before removing it.",
  resume: "If your dream is paused while you wait for a result, choose Resume learning on its Dream Book card.",
  rank: "Open My Rank → Ranking Test to join the weekly test. The leaderboard on the same page shows how you compare with other learners.",
  referrals: "Open Refer & Earn and share your invitation link. Check Rewards wallet there for your balance and Reward history for past rewards.",
  settings: "Open Settings & Help to edit personal details, manage payments, check notifications or contact the team. You can also find the privacy notice there.",
  profile: "Open your profile photo or go to Settings & Help → Personal details to change your name, photo or contact details.",
  inbox: "Tap the bell to open Notifications. Use Mark all read to keep the messages, Select to clear individual ones or Clear all to empty the list.",
  tour: "Open Guide at the top of your workspace. Choose the tour to explore the app or listen to the welcome audio. You can replay either from Guide.",
  notes: `Go to Training Arena → Saved notes to revisit your notes. An EVA note or study plan costs ${activityPrices.note} credit.`,
  custom: `Open Training Arena → Custom tests to build a test from reviewed questions. Each custom test costs ${activityPrices.exam} credits.`,
  history: "Open Training Arena → History for earlier attempts, or Redo papers to practise a previous paper again.",
  weekly: "Open My Evolution, pick your exam and choose Weekly report card beside Date range. Pro adds a four-week accuracy trend to help you spot changes.",
  streak: "A streak freeze protects your exam streak on a missed day. Standard includes two freezes each month and Pro includes four.",
  payments: "Go to AI Wallet → Wallet history to check your payments and credits. For a payment issue, tell the team what went wrong here without sharing card details or codes.",
  renewal: "Open AI Wallet. On Pro, use Switch to annual or Switch to monthly. On Standard, choose the billing period or credit bundle you want at renewal. To stop an existing automatic renewal, choose Cancel renewal on the subscription. Your paid access continues until expiry.",
  contact: "Send your question here or open Settings & Help → Feedback & suggestions. You can also email hello@toprankai.online.",
  challenge: `Open Brain Studio and choose today’s extra challenge. Games have a How to play demo, and each play or retry costs ${activityPrices.game} credit.`,
  paperCost: `Each paper costs ${activityPrices.exam} credits. Starting a prepared paper or resuming it costs nothing extra. Check the price in Training Arena before preparing it.`,
  account: "If you forgot your password, choose “Forgot your password?” on the sign-in page. Never share your password or verification code in this chat.",
  training: "In Dream Book, choose your exam and tap Create my Top Rank Plan if needed. Select Start training, then prepare or start your paper in Training Arena. Guide-only exams don’t have practice papers.",
  schedule: "Open Dream Book, tap the three dots on your exam and choose Edit dream to change your target date, difficulty or daily schedule.",
  games: `Everyone can play the 16 regular Brain Studio games with credits. Pro members can unlock 20 more games for ${gameBundlePrice} credits once. Each play or retry costs ${activityPrices.game} credit. Unlocking and playing the first round costs ${gameBundlePrice + activityPrices.game} credits total. Collection games require active Pro.`,
  audio: `The Brain Audio Library requires Pro. A one-month pass costs ${activityPrices.audioMonth} credits when recordings are available. The welcome audio in Guide is separate and free.`,
  results: "Open My Evolution to see your progress. Choose Review latest exam to go back over your answers.",
  supportCost: "On Free, I answer product questions using quick replies at no cost. Standard and Pro use AI for 1 credit per answer. Replies from the team are free on every plan.",
  free: "You get 10 credits once at registration. Use them for one paper or smaller activities. EVA Basic Assessment and preset support replies are free. See AI Wallet for the features and prices of Standard and Pro.",
  study: "I’m EVA, your TopRank assistant. I can show you around the app here. Open Talk to EVA to ask about an exam, understand mistakes or plan revision. Study replies cost one credit each.",
  tools: "With Standard or Pro, tap the paperclip here to attach a screenshot or the microphone to dictate. In study chat, the paperclip accepts a short .txt note.",
};

const shortcuts = new Map(Object.entries({
  u: "you", ur: "your", r: "are", wht: "what", wat: "what", wut: "what", wdym: "what do you mean",
  y: "why", nt: "not", wrng: "wrong", sayin: "saying", pls: "please", plz: "please",
  thx: "thanks", ty: "thanks", tnx: "thanks", thanx: "thanks", thnx: "thanks", creds: "credits",
  mob: "mobile", mbl: "mobile", phn: "phone", cel: "phone", drim: "dream", drm: "dream", dreem: "dream", drem: "dream", abt: "about",
  toprnk: "toprank", exm: "exam", sudoko: "sudoku", notif: "notifications", msg: "message",
  hw: "how", cn: "can", wats: "whats", knw: "know", qns: "questions", hlp: "help", sub: "subscription", prc: "price", gm: "good morning", gn: "good night",
}));

// A single insertion, deletion, substitution or neighbouring letter swap.
// Only correct longer help terms. Guessing short words can turn "name" into "game".
const keywords = [
  "mobile", "android", "iphone", "tablet", "browser", "laptop", "desktop", "computer",
  "world", "games", "audio", "challenge", "membership", "annual", "monthly", "billing",
  "toprankai", "toprank", "dream", "dreams", "dreambook", "target", "difficulty", "dashboard",
  "notifications", "notification", "referral", "rewards", "leaderboard", "ranking", "streak",
  "practice", "papers", "history", "revision", "profile", "settings", "privacy", "payment",
  "sudoku", "customize", "customization", "evolution", "studio", "guide",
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

// Never autocorrect a real title word (e.g. "glide" into "guide").
const gameWords = new Set(brainGames.flatMap(({ title }) => title.toLowerCase().replace(/['’]/g, "").split(" ")));

function normalizeWord(word: string) {
  const shortcut = shortcuts.get(word);
  if (shortcut) return shortcut;
  if (/^(?:h+i+|h+e+y+a*|h+e*l+o+|h+y+|hiya+|helo+|hai+|yo+|sup+)$/.test(word)) return "hello";
  if (/^(?:om+g+|wt+f+)$/.test(word)) return word.startsWith("o") ? "omg" : "wtf";
  if (/^(?:thanks+|thankyou+)$/.test(word)) return "thanks";
  if (word.length < 5 || word.length > 16 || !/^[a-z]+$/.test(word) || keywords.includes(word) || gameWords.has(word)) return word;
  return keywords.find((key) => closeWord(word, key)) ?? word;
}

const corrections = [
  /\b(what (are )?you (saying|talking|on about)|what do you mean|what was that)\b/,
  /\b(not|isnt) (quite |even )?(right|true|correct|helpful|what i (asked|meant|wanted))\b/,
  /\b(incorrect|wrong|false|nonsense|useless|stop repeating|you misunderstood)\b/,
  /\b(makes? no sense|doesnt make sense|i (dont|didnt) understand (you|that))\b/,
  /\b((didnt|did not) (help|work)|doesnt work|not working)\b/,
  /^(?:(?:eva|bro|dude|hello) )?(?:wtf|wth)(?: (?:eva|bro|dude)| is (?:this|that)| are you saying)?$/,
];

// Match actions before generic feature names. A greeting or the product name
// in a longer question should never hide the learner's actual request.
const topics: [RegExp, keyof typeof supportFacts][] = [
  [/\bpassword\b/, "account"],
  [/\b(verify|verification|otp|email code)\b/, "verification"],
  [/\b(sign ?up|register|registration|create (my |an? )?account|new account|minimum age|age limit|join toprank)\b/, "signup"],
  [/\b(sign ?in|log ?in)\b/, "signIn"],
  [/\b(install|download (the )?(app|toprank(?: ?ai)?)|home screen|play store|app store)\b/, "install"],
  [/\b(negative mark(ing|s)|scoring|scored|answer key|marking scheme|marks calculated)\b/, "scoring"],
  [/\b(multiple|more than one|two|several|many) (different )?(exams?|dreams?)\b/, "multiple"],
  [/\b(exam directory|exam guides?|exam list|available exams?|which exams?|what exams?|exams? (are )?(supported|available)|syllabus|preparation available|exam pattern)\b/, "coverage"],
  [/\b(preparing|taking (so )?long|still waiting|paper ready|paper generation|not ready|countdown)\b/, "waiting"],
  [/\b(weekly report|weekly summary|accuracy trend|weekly progress|analytics)\b/, "weekly"],
  [/\b(report|bugs?|feedback|suggestions?|complaint)\b/, "feedback"],
  [/\b(notifications?|inbox|alerts?|bell|mark all read|clear all|reminders?)\b/, "inbox"],
  [/\b(refer(?:ral)?s?|refer and earn|invite|invitation|rewards?|earned credits|earn credits)\b/, "referrals"],
  [/\b(personali[sz](e|ation)|customi[sz](e|ation)|preferences|coaching|confidence|customise eva)\b/, "personalize"],
  [/\b(screenshot|attach(ment)?|microphone|mic|upload|dictation|dictate|voice)\b/, "tools"],
  [/\b(email support|contact|help desk|customer (care|support))\b/, "contact"],
  [/\b(profile|personal details|photo|avatar|(?:phone|mobile) (?:number|no)|change (my )?(email|name))\b/, "profile"],
  [/\b(settings?|privacy)\b/, "settings"],
  [/\b(eva apex|elite hybrid assessment|intensive toprank training|adaptive brain training)\b/, "pro"],
  [/\b(eva focus|hybrid assessment|toprank practice|brain training essentials)\b/, "standard"],
  [/\b(assessments?|diagnostic|dream test|general test)\b/, "assessment"],
  [/\b(guide|tour|walkthrough|intro(?:duction)?|welcome audio|getting started|where (do|can) i start)\b/, "tour"],
  [/\b(my world|dashboard|home ?page|missions?)\b/, "world"],
  [/\b(rank(?:ing)?s?|leader ?board|weekly test)\b/, "rank"],
  [/\b(streaks?|freezes?)\b/, "streak"],
  [/\b(renew(?:al)?|auto ?renew(?:al)?|cancel|unsubscribe|switch billing|change billing|(switch|change) (from |to )?(monthly|annual|yearly))\b/, "renewal"],
  [/\b(receipts?|payments?|transactions?|wallet history|billing history|download (my )?invoice)\b/, "payments"],
  [/\b(audio|recordings?|listening pass|brain music)\b/, "audio"],
  [/\b(extra challenge|daily challenge|how to play)\b/, "challenge"],
  [/\b(games?|brain studio|collection|puzzles?|brain training|memory|aptitude)\b/, "games"],
  [/\b(custom tests?|custom exams?|custom papers?)\b/, "custom"],
  [/\b(saved notes|notes?|study plans?|revision)\b/, "notes"],
  [/\b(redo|retake|training history|exam history|past papers?|previous papers?|old papers?)\b/, "history"],
  [/\b(retry|retries|replay)\b/, "games"],
  [/\b(results?|scores?|marks|progress|review|evolution|accuracy|mistakes?)\b/, "results"],
  [/\b(target|schedule|timing|calendar|planner|exam date|start time|exam time|papers per day|difficulty|prep(aration)? level|time ?table)\b/, "schedule"],
  [/\b(dreams?|dream ?book|goals?|ambitions?)\b/, "dream"],
  [/\b(training|arena|mocks?|practi[sc]e|papers?|daily test|prepare|preparation|syllabus|exams?|tests?)\b/, "training"],
  [/\b(support (cost|free|price)|eva support|ai repl(y|ies))\b/, "supportCost"],
  [/\b(free|trial)\b/, "free"],
  [/\b(subscriptions?|membership|plans?|pricing|prices?|upgrade|standard|pro|annually|annual|monthly|yearly|billing)\b/, "plans"],
  [/\b(credits?|wallet|top ?ups?|balance|support (cost|free|price))\b/, "credits"],
  [/\b(who are you|what (can|do) you do|about yourself|your name|who is eva|what is eva|how does eva|what can eva|ask eva|talk to eva|study eva|chatbot|study chat|doubts?)\b/, "study"],
  [/\b(mobiles?|smart ?phones?|phones?|android|iphone|ipad|ios|tablets?|mobilefriendly)\b/, "mobile"],
  [/\b(desktop|laptop|computer|pc|macbook)\b/, "desktop"],
  [/\b(about (you|us)|what (do you|does it) offer|features?|what is this|what can i do here)\b/, "about"],
  [/^(?:(?:hello|bro|please|eva) )*(?:what is |whats |wtf is |what exactly is |tell me (?:more )?about |about |explain |what does |how (?:does|to use) )?(?:toprank(?: ?ai)?|this (?:website|site|app|platform))(?: (?:all about|about|do|offer|work|mean|please))?$/, "about"],
  [/\b(help|support)\b/, "contact"],
  [/^(?:who is |what is |whats )?eva$/, "study"],
];

// Reuse the published FAQ and the directory. A listing alone does not
// establish that a particular paper or question set is available.
const clean = (text: string) => text.normalize("NFKC").toLowerCase().replace(/['’]/g, "")
  .replace(/([a-z])\1{2,}/g, "$1$1").match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const faq = new Map(questions.map(({ q, a }) => [clean(q).join(" "), a]));
const directoryNames = directoryRecords.flatMap(exam => [exam.code, exam.name, ...(exam.aliases ?? [])])
  .map(name => clean(name).join(" ")).filter(name => name.length >= 3);

const gameNames = brainGames.map((game) => ({
  game, name: game.title.toLowerCase().replace(/['’]/g, ""),
}));

function productAnswer(text: string) {
  if (/\b(credits?|balance|top ?ups?)\b/.test(text) && /\b(expir\w*|carry over|roll ?over|unused|validity|last)\b/.test(text)) return supportFacts.expiry;
  if (/\b(how long|time taken|how much time|still waiting|taking time|5 min\w*)\b/.test(text) && /\b(paper|exam|prepare|preparing)\b/.test(text)) return supportFacts.waiting;
  if (/\b(papers?|exams?)\b/.test(text) && /\bwhen\b.*\bready\b/.test(text)) return supportFacts.waiting;
  if (/\bhow many (daily )?(papers|tests|mocks)\b/.test(text)) return supportFacts.workload;
  if (/\b(top ?ups?|buy credits|purchase credits|credit packs?|(?:100|200|500) credits)\b/.test(text) && !/\b(games?|collection|unlock|pro|standard|bundle)\b/.test(text)) return supportFacts.topup;
  const dream = /\b(dreams?|dream ?book|exams?|goals?)\b/.test(text);
  if (dream && /\b(remove|delete|erase)\b/.test(text)) return supportFacts.removeDream;
  if (dream && /\b(make current|switch|primary|main dream|current dream)\b/.test(text)) return supportFacts.switchDream;
  if (/\b(resume learning|paused dream|waiting for result)\b/.test(text)) return supportFacts.resume;
  if (dream && /\b(edit|update|modify|change|reschedule)\b/.test(text)) return supportFacts.schedule;
  if (dream && /\b(add|create|new|another|select|choose|pick|set up)\b/.test(text) && !/\b(assessment|date|time|test|papers?)\b/.test(text)) return supportFacts.dream;
  if (/\b(papers?|daily exams?)\b/.test(text) && /\b(credits?|price|cost|charge)\b/.test(text) && !/\bcustom\b/.test(text))
    return supportFacts.paperCost;
  if (/\bpro\b/.test(text) && /\bstandard\b/.test(text)) return supportFacts.standard + " " + supportFacts.pro;
  if (/\b(pro|standard)\b/.test(text) && !/\b(cancel|switch|renewal|upgrade|games?|audio|voice|profile|personalize|assessment|support|notifications?|streaks?)\b/.test(text)) {
    if (!/\bstandard\b/.test(text)) return supportFacts.pro;
    if (!/\bpro\b/.test(text)) return supportFacts.standard;
  }
  const padded = " " + text + " ";
  const named = gameNames.find(({ name }) => padded.includes(" " + name + " "));
  const alias = text.match(/\b(sudoku|knight)\b/)?.[1];
  const game = named?.game ?? (alias && brainGames.find(g => g.id === alias));
  if (game) return /\b(credits?|unlock|cost)\b/.test(text)
    ? supportFacts.games
    : "Brain Studio → " + game.title + ". " + game.instructions;
  const topic = topics.find(([pattern]) => pattern.test(text));
  if (topic) return supportFacts[topic[1]];
  if (/\b(jee|upsc|psc|ssc|ibps|icar)\b/.test(text) ||
      directoryNames.some(name => text === name || (name.length >= 4 && padded.includes(" " + name + " "))))
    return supportFacts.coverage;
}

export function supportAnswer(message: string) {
  const words = clean(message);
  const published = faq.get(words.join(" "));
  if (published) return published;
  const text = words.map(normalizeWord).join(" ").replace(/\btop rank( ai)?\b/g, "toprank$1");
  if (!text && /👋/.test(message)) return "Hello, EVA here 😊 How can I help you?";

  // A learner reviewing wrong answers is asking about the exam, not correcting EVA.
  const review = /\b(review|see|check|find|show|explain)\b.*\b(wrong|incorrect) (answers?|questions?)\b/.test(text);
  if (!review && corrections.some((pattern) => pattern.test(text))) return supportCorrection;
  if (/\b(human|agent|talk to (the )?team|real person|someone from support)\b/.test(text)) return teamFollowUp;
  if (/\b(refunds?|charged|deducted|debited|missing|payment failed|paid twice|cant (log in|pay)|locked out|not credited|not received|didnt (get|receive)|havent received|hasnt arrived)\b/.test(text)) return supportHandoff;

  if (review) return supportFacts.results;

  if (/^(?:eva )?(?:hello|good (?:morning|afternoon|evening))(?: (?:there|eva|bro|friend|hello))*$/.test(text))
    return "Hello, EVA here 😊 How can I help you?";
  const chat = text.replace(/^(?:hello |eva )+/, "").replace(/ (?:eva|please)$/, "");
  if (/^(how are you|how are you doing|whats up|hru)$/.test(chat)) return "I’m here and ready to help 😊 What’s on your mind?";
  if (/^(thanks|thank you)( so much| a lot)?$/.test(chat)) return "You’re welcome 😊 I’m here if you need anything else.";
  if (/^(bye+|goodbye|good night)$/.test(chat)) return "See you soon 👋 Good luck with your preparation!";
  if (/^(help|support|i need (help|support)|can you help( me)?|please help( me)?)$/.test(chat)) return "Of course 😊 Are you asking about credits, a plan, an assessment or something else?";
  if (chat === "omg") return "Oh! What happened? Tell me a little more so I can help.";
  return productAnswer(text) ?? supportHandoff;
}
