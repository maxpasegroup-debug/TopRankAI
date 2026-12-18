import { reviewedParts } from "./additional-papers";
import { gateCs, jeeAdvanced } from "./engineering-papers";

export type PatternSection = {
  name: string;
  subjectCode?: string;
  questionCount: number;
  mcqCount?: number;
  numericalCount?: number;
  multiCount?: number;
  response?: "DRAWING" | "WRITTEN";
  partialCredit?: boolean;
  sharedStem?: boolean;
  marksPerQuestion: number;
  negativeMarks: number;
  totalMarks?: number;
  note?: string;
  scope?: string;
  options?: number;
  qualifyingOnly?: boolean;
};

export type PatternPart = {
  code: string;
  name: string;
  description?: string;
  durationMinutes: number;
  totalQuestions: number;
  totalMarks: number;
  sections: PatternSection[];
  verified: boolean;
  sourceUrl?: string;
  blocks?: { questions: number; minutes: number }[];
};

// Source: Kerala PSC 2026 degree preliminary syllabus and May 2026 examination programme.
const keralaDegreeSections: [string, number][] = [
  ["History", 10], ["Geography", 5], ["Economics", 5], ["Civics", 5],
  ["Indian Constitution", 5], ["Arts, Literature, Culture and Sports", 10],
  ["Basics of Computer", 5], ["Science and Technology", 5],
  ["Simple Arithmetic, Mental Ability and Reasoning", 20], ["General English", 20], ["Regional Language", 10],
];
export function directoryDefaultParts(code: string): PatternPart[] {
  if (code === "KERALA_PSC") return [keralaDegreePrelim];
  if (code === "AIIMS_NORCET") return norcet;
  if (code === "CUET") return cuet;
  if (code === "UGC_NET") return ugcNet;
  if (code === "AISSEE") return sainik;
  if (code === "ICAR_AIEEA_PG") return icarPg;
  if (code === "ICAR_AICE_PHD") return icarPhd;
  const bank=bankPrelims[code];
  if (bank) return [bank];
  return [];
}

// A timed block is a navigation boundary, independent of the syllabus split.
function mcqs(exam: string, name: string, count: number, marks: number, penalty: number, scope: string): PatternSection {
  return { name, subjectCode: "PRACTICE_" + exam, questionCount: count, mcqCount: count,
    marksPerQuestion: marks, negativeMarks: penalty, totalMarks: count * marks, scope };
}

// NTA UGC-NET December 2026 bulletin, Annexure II. Keep leading zeroes in subject codes.
const netSubjects: [code: string, name: string, languagePaper?: boolean][] = [
  ["46", "Adult Education / Continuing Education / Andragogy / Non-Formal Education"],
  ["07", "Anthropology"],
  ["49", "Arab Culture and Islamic Studies"],
  ["29", "Arabic", true],
  ["67", "Archaeology"],
  ["36", "Assamese", true],
  ["19", "Bengali", true],
  ["94", "Bodo", true],
  ["60", "Buddhist, Jaina, Gandhian and Peace Studies"],
  ["32", "Chinese", true],
  ["08", "Commerce"],
  ["72", "Comparative Literature"],
  ["62", "Comparative Study of Religions"],
  ["87", "Computer Science and Applications"],
  ["68", "Criminology"],
  ["11", "Defence and Strategic Studies"],
  ["33", "Dogri", true],
  ["01", "Economics"],
  ["09", "Education"],
  ["88", "Electronic Science"],
  ["30", "English", true],
  ["89", "Environmental Sciences"],
  ["71", "Folk Literature"],
  ["82", "Forensic Science"],
  ["39", "French (French Version)", true],
  ["80", "Geography"],
  ["44", "German", true],
  ["37", "Gujarati", true],
  ["20", "Hindi", true],
  ["102", "Hindu Studies"],
  ["06", "History"],
  ["12", "Home Science"],
  ["92", "Human Rights and Duties"],
  ["50", "Indian Culture"],
  ["103", "Indian Knowledge System"],
  ["45", "Japanese", true],
  ["21", "Kannada", true],
  ["84", "Kashmiri", true],
  ["85", "Konkani", true],
  ["55", "Labour Welfare / Personnel Management / Industrial Relations / Human Resource Management"],
  ["58", "Law"],
  ["59", "Library and Information Science"],
  ["31", "Linguistics"],
  ["18", "Maithili", true],
  ["22", "Malayalam", true],
  ["17", "Management"],
  ["35", "Manipuri", true],
  ["38", "Marathi", true],
  ["63", "Mass Communication and Journalism"],
  ["66", "Museology & Conservation"],
  ["16", "Music"],
  ["34", "Nepali", true],
  ["23", "Oriya", true],
  ["83", "Pali", true],
  ["65", "Performing Art - Dance/Drama/Theatre"],
  ["42", "Persian", true],
  ["03", "Philosophy"],
  ["47", "Physical Education"],
  ["02", "Political Science"],
  ["90", "Politics including International Relations and International Studies"],
  ["15", "Population Studies"],
  ["91", "Prakrit", true],
  ["04", "Psychology"],
  ["14", "Public Administration"],
  ["24", "Punjabi", true],
  ["43", "Rajasthani", true],
  ["41", "Russian", true],
  ["25", "Sanskrit", true],
  ["73", "Sanskrit traditional subjects"],
  ["95", "Santali", true],
  ["101", "Sindhi", true],
  ["81", "Social Medicine & Community Health"],
  ["10", "Social Work"],
  ["05", "Sociology"],
  ["40", "Spanish", true],
  ["26", "Tamil", true],
  ["27", "Telugu", true],
  ["93", "Tourism Administration and Management"],
  ["70", "Tribal and Regional Language/Literature"],
  ["28", "Urdu", true],
  ["79", "Visual Art"],
  ["74", "Women Studies"],
  ["100", "Yoga"],
  ["104", "Disaster Management"],
  ["105", "Ayurveda Biology"],
  ["106", "Forestry"],
  ["107", "Statistics"],
];

// §§3.2–3.5. One continuous timer for both compulsory papers.
const ugcNet: PatternPart[] = netSubjects.map(([code, subject, languagePaper]) => ({
  code: "NET_" + code,
  name: subject + " (" + code + ")",
  sourceUrl: "https://cdnbbsr.s3waas.gov.in/s301eee509ee2f68dc6014898c309e86bf/uploads/2026/10/20261016860019603.pdf",
  verified: true, totalQuestions: 150, totalMarks: 300, durationMinutes: 180,
  sections: [
    {
      ...mcqs("UGC_NET", "Paper 1 · Teaching and research aptitude", 50, 2, 0,
        "UGC NET Paper I. Reasoning, comprehension, divergent thinking, teaching and research aptitude and general awareness."),
      subjectCode: "GENERAL_AWARENESS",
    },
    {
      ...mcqs("UGC_NET", "Paper 2 · " + subject, 100, 2, 0,
        "UGC NET Paper II. Assess postgraduate domain knowledge for subject " + code + " (" + subject + ")." +
        (languagePaper ? " Write the question and all answer choices in " + subject + "." : "")),
      subjectCode: "UGC_NET_" + code,
    },
  ],
}));

// CUET (UG) 2026 bulletin, §2.6 and the list of test paper codes.
const cuetSubjects: [number, string][] = [
  [101, "English"],
  [102, "Hindi"],
  [103, "Assamese"],
  [104, "Bengali"],
  [105, "Gujarati"],
  [106, "Kannada"],
  [107, "Malayalam"],
  [108, "Marathi"],
  [109, "Odia"],
  [110, "Punjabi"],
  [111, "Tamil"],
  [112, "Telugu"],
  [113, "Urdu"],
  [301, "Accountancy / Book Keeping"],
  [302, "Agriculture"],
  [303, "Anthropology"],
  [304, "Biology/ Biological Science/ Biotechnology/Biochemistry"],
  [305, "Business Studies"],
  [306, "Chemistry"],
  [307, "Environmental Science"],
  [308, "Computer Science / Information Practices"],
  [309, "Economics / Business Economics"],
  [312, "Fine Arts/Visual Arts/Commercial Arts"],
  [313, "Geography / Geology"],
  [314, "History"],
  [315, "Home Science"],
  [316, "Knowledge Tradition - Practices in India"],
  [318, "Mass Media / Mass Communication"],
  [319, "Mathematics / Applied Mathematics"],
  [320, "Performing Arts (Dance, Drama, Music)"],
  [321, "Physical Education (Yoga, Sports)"],
  [322, "Physics"],
  [323, "Political Science"],
  [324, "Psychology"],
  [325, "Sanskrit"],
  [326, "Sociology"],
  [501, "General Aptitude Test"],
];

const cuet: PatternPart[] = cuetSubjects.map(([id, name]) => {
  // Preserve the two unambiguous codes already saved in student profiles.
  const code = id === 101 ? "LANGUAGE" : id === 501 ? "GENERAL_APTITUDE" : "TEST_" + id;
  const scope = id < 200
    ? "Reading comprehension, literary aptitude and vocabulary. Write questions and answer choices in " + name + "."
    : id === 501
      ? "General knowledge, current affairs, mental and numerical ability, quantitative, logical and analytical reasoning."
      : "NCERT-based CUET UG domain syllabus for " + id + " " + name + ".";
  return {
    code, name: id + " · " + name, verified: true, durationMinutes: 60, totalQuestions: 50, totalMarks: 250,
    sourceUrl: "https://cdnbbsr.s3waas.gov.in/s3d1a21da7bca4abff8b0b61b87597de73/uploads/2026/01/202601031633478370.pdf",
    sections: [{...mcqs("CUET", name, 50, 5, 1, scope), subjectCode: "CUET_" + id}],
  };
});

// NIFT 2026 prospectus, pp.131–136. B.F.Tech requires both GAT sections.
const niftBfTech: PatternPart = {
  code: "BFTECH", name: "B.F.Tech · GAT A and B", verified: true,
  sourceUrl: "https://nift.ac.in/sites/default/files/2026-08/Admission-Prospectus-2026.pdf",
  totalQuestions: 150, totalMarks: 150, durationMinutes: 180,
  blocks: [{questions:100, minutes:120}, {questions:50, minutes:60}],
  sections: ([
    ["A · Communication and English comprehension", "ENGLISH", 40],
    ["A · Quantitative ability", "QUANTITATIVE_APTITUDE", 20],
    ["A · Analytical and logical ability", "DESIGN_APTITUDE", 15],
    ["A · General knowledge and current affairs", "GENERAL_AWARENESS", 25],
    ["B · Quantitative ability", "QUANTITATIVE_APTITUDE", 15],
    ["B · Analytical and logical ability", "DESIGN_APTITUDE", 15],
    ["B · Case study", "DESIGN_APTITUDE", 20],
  ] as const).map(([name, subjectCode, count]) => ({
    ...mcqs("NIFT_ENTRANCE", name, count, 1, 0.25, "NIFT B.F.Tech General Ability Test " + name +
      (name.endsWith("Case study") ? ". Include a self-contained industry scenario and test managerial decision making." : ".")),
    subjectCode,
  })),
};

// AIIMS Notice 103/2026, 24 July 2026, Scheme of Examination, pp. 10–11.
const norcetSource = "https://www.aiimsexams.ac.in/landingpage/notice";
const norcet: PatternPart[] = [
  {
    code: "STAGE_I", name: "NORCET Stage I · Preliminary", verified: true, sourceUrl: norcetSource,
    description: "AIIMS Notice 103/2026 · Five timed sections of 20 questions each.",
    durationMinutes: 90, totalQuestions: 100, totalMarks: 100,
    blocks: Array.from({length:5}, () => ({questions:20, minutes:18})),
    sections: [
      mcqs("AIIMS_NORCET", "General Knowledge & Aptitude", 20, 1, 1/3, "NORCET Stage I general knowledge and aptitude for nursing officer candidates."),
      mcqs("AIIMS_NORCET", "Nursing", 80, 1, 1/3, "NORCET Stage I nursing syllabus at the essential qualification level. Cover knowledge taught in nursing courses."),
    ],
  },
  {
    code: "STAGE_II", name: "NORCET Stage II · Main", verified: true, sourceUrl: norcetSource,
    description: "AIIMS Notice 103/2026 · Four timed sections of 40 questions each.",
    durationMinutes: 180, totalQuestions: 160, totalMarks: 160,
    blocks: Array.from({length:4}, () => ({questions:40, minutes:45})),
    sections: [mcqs("AIIMS_NORCET", "Nursing competency", 160, 1, 1/3,
      "NORCET Main covers the nursing course syllabus at the essential qualification level. Use case scenarios to test nursing skills and competency.")],
  },
];

// NTA AISSEE 2027 information bulletin §§4.4–4.6, Appendices II and III.
const sainikSource = "https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/11/202611031403322790.pdf";
const sainik: PatternPart[] = [
  {
    code: "CLASS_VI", name: "AISSEE · Class VI (English medium)", verified: true, sourceUrl: sainikSource,
    durationMinutes: 150, totalQuestions: 125, totalMarks: 300,
    sections: [
      mcqs("AISSEE", "Language", 25, 2, 0, "Class VI entrance, English. Comprehension, grammar, vocabulary, sentence formation, spelling and idioms."),
      mcqs("AISSEE", "Class VI · Mathematics", 50, 3, 0, "Class VI entrance. Natural numbers, fractions, LCM and HCF, ratio, percentage, geometry, measurement and conversion of units."),
      mcqs("AISSEE", "Class VI · Intelligence", 25, 2, 0, "Class VI entrance. Analogies, patterns, classification, logical analysis and reasoning."),
      mcqs("AISSEE", "General Knowledge", 25, 2, 0, "Class VI entrance. Everyday science, environment, India, culture, sport and important events."),
    ],
  },
  {
    code: "CLASS_IX", name: "AISSEE · Class IX", verified: true, sourceUrl: sainikSource,
    durationMinutes: 180, totalQuestions: 150, totalMarks: 400,
    sections: [
      mcqs("AISSEE", "Class IX · Mathematics", 50, 4, 0, "Class IX entrance. Rational numbers, linear equations, exponents, factorisation, geometry, mensuration and data handling."),
      mcqs("AISSEE", "Class IX · Intelligence", 25, 2, 0, "Class IX entrance. Analogies, patterns, classification, logical analysis and reasoning."),
      mcqs("AISSEE", "English", 25, 2, 0, "Class IX entrance. Comprehension, tenses, articles, prepositions, voice, speech, synonyms and antonyms."),
      mcqs("AISSEE", "General Science", 25, 2, 0, "Class IX entrance. Force, pressure, friction, light, sound, fuels, combustion, crops and microorganisms."),
      mcqs("AISSEE", "Social Science", 25, 2, 0, "Class IX entrance. Indian history, the Constitution, parliament, judiciary, resources, agriculture and industries."),
    ],
  },
];

// NTA 2026 ICAR AIEEA (PG) §2.3 and major subject groups in Annexure I.
const icarPg: PatternPart[] = [
  "Plant Biotechnology", "Plant Sciences", "Physical Science", "Entomology and Nematology",
  "Agronomy", "Social Sciences", "Statistical Sciences", "Horticulture", "Forestry, Agroforestry and Silviculture",
  "Agricultural Engineering and Technology", "Community Science", "Animal Biotechnology", "Veterinary Science",
  "Animal Sciences", "Fisheries Science", "Dairy Science", "Dairy Technology", "Food Science Technology",
  "Agri Business Management", "Water Science and Technology",
].map((name,index) => ({
  code:"PG_"+(index+1), name, verified:true, durationMinutes:120, totalQuestions:120, totalMarks:480,
  sourceUrl:"https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/05/202605091397132773.pdf",
  sections:[mcqs("ICAR_AIEEA_PG",name,120,4,1,"English medium ICAR AIEEA PG entrance. Major subject group "+(index+1)+": "+name+". Cover its agricultural and allied science subdisciplines at undergraduate level.")],
}));

// NTA 2026 AICE-JRF/SRF (PhD) §2.3, Table 1. A single specialisation determines B and C.
const icarGroups = [
  ["Crop Sciences I","Genetics and Plant Breeding","Seed Science and Technology","Plant Genetic Resources"],
  ["Crop Sciences II","Plant Pathology","Nematology","Entomology","Sericulture"],
  ["Crop Sciences III","Biochemistry","Plant Physiology","Molecular Biology and Biotechnology","Microbiology"],
  ["Horticulture","Vegetable Science","Fruit Science","Floriculture and Landscaping","Plantation, Spices, Medicinal and Aromatic Crops","Post Harvest Management"],
  ["Veterinary and Animal Sciences I","Animal Genetics and Breeding","Animal Nutrition","Livestock Production Management","Livestock Products Technology","Poultry Science"],
  ["Veterinary and Animal Sciences II","Veterinary Parasitology","Veterinary Public Health and Epidemiology","Veterinary Microbiology","Veterinary Pathology"],
  ["Veterinary and Animal Sciences III","Veterinary Medicine","Veterinary Pharmacology and Toxicology","Animal Reproduction, Gynaecology and Obstetrics","Veterinary Surgery and Radiology","Veterinary Anatomy"],
  ["Veterinary and Animal Sciences IV","Veterinary Physiology","Veterinary Biochemistry","Veterinary Biotechnology"],
  ["Dairy Science, Dairy Technology and Food Technology","Dairy Chemistry","Food Processing Technology","Dairy Microbiology","Dairy Technology","Dairy Engineering"],
  ["Agricultural Engineering and Technology","Farm Machinery and Power Engineering","Soil and Water Conservation Engineering","Processing and Food Engineering","Renewable Energy Engineering","Irrigation and Drainage Engineering"],
  ["Community Science","Resource Management and Consumer Science","Apparel and Textiles Science","Human Development and Family Studies","Food and Nutrition","Extension Education and Community Management"],
  ["Fishery Science I","Fisheries Resource Management","Fish Processing Technology","Fishing Technology and Engineering","Aquatic Environmental Management"],
  ["Fishery Science II","Aquaculture","Aquatic Animal Health Management","Fish Nutrition and Feed Technology"],
  ["Fishery Science III","Fish Genetics and Breeding","Fish Biotechnology","Fish Physiology and Biochemistry"],
  ["Natural Resource Management I","Forestry","Agricultural Meteorology","Agricultural Physics","Environmental Science"],
  ["Natural Resource Management II","Agronomy","Soil Sciences","Agricultural Chemicals","Water Science and Technology"],
  ["Agricultural Economics and Agri-Business Management","Agricultural Economics","Agri-business Management"],
  ["Agricultural Extension","Agricultural Extension Education"],
  ["Agricultural Statistics","Agricultural Statistics","Bioinformatics","Computer Application"],
];
const icarPhd: PatternPart[] = icarGroups.flatMap(([group,...subjects],g) => subjects.map((name,i)=>({
  code:"PHD_"+(g+1)+"_"+(i+1), name, verified:true, durationMinutes:120, totalQuestions:120, totalMarks:480,
  sourceUrl:"https://cdnbbsr.s3waas.gov.in/s388a839f2f6f1427879fc33ee4acf4f66/uploads/2026/05/202605091119545189.pdf",
  sections:[
    mcqs("ICAR_AICE_PHD","A · General knowledge and reasoning",20,4,1,"English. Environment, society, agriculture, animal husbandry, dairying, fisheries and allied sciences. Test reasoning and everyday observations."),
    mcqs("ICAR_AICE_PHD","B · "+group,50,4,1,"English. ICAR core group "+group+". Cover these subjects: "+subjects.join(", ")),
    mcqs("ICAR_AICE_PHD","C · "+name,50,4,1,"English. Specialised questions at master's degree level on "+name+"."),
  ],
})));

// Objective first stages only. Descriptive tests are separate papers.
type BankSection = [name:string, questions:number, minutes:number, qualifyingOnly?:boolean];
function prelim(code:string, name:string, sourceUrl:string, rows:BankSection[], penalty=.25): PatternPart {
  const sections=rows.map(([title,count,,qualifyingOnly])=>({
    ...mcqs(code,title,count,1,penalty,name+". English medium. "+title+" at the preliminary examination level."),
    options:5,...(qualifyingOnly ? {qualifyingOnly} : {}),
  }));
  return {code:"PRELIMS", name, sourceUrl, verified:true, sections,
    totalQuestions:sections.reduce((n,s)=>n+s.questionCount,0),
    totalMarks:sections.reduce((n,s)=>s.qualifyingOnly?n:n+s.questionCount,0),
    durationMinutes:rows.reduce((n,r)=>n+r[2],0),
    blocks:rows.map(([,questions,minutes])=>({questions,minutes})),
  };
}
const rrbNotice = "https://www.ibps.in/wp-content/uploads/CRP-RRBs-XV-notification.pdf";
const bankPrelims:Partial<Record<string,PatternPart>> = {
  IBPS_RRB_SCALE_I:prelim("IBPS_RRB_SCALE_I","RRB Officer Scale I · Preliminary",rrbNotice,
    [["Reasoning",40,25],["Quantitative Aptitude",40,20]]),
  IBPS_RRB_OFFICE_ASSISTANT:prelim("IBPS_RRB_OFFICE_ASSISTANT","RRB Office Assistant · Preliminary",rrbNotice,
    [["Reasoning",40,25],["Numerical Ability",40,20]]),
  SBI_JA:prelim("SBI_JA","SBI Junior Associate · Preliminary (CRPD/CR/2026-27/17)",
    "https://www.careerpower.in/blog/wp-content/uploads/2026/08/11162640/JA_2026_Detailed_Advt_Eng.pdf",
    [["English Language",30,20],["Numerical Ability",35,20],["Reasoning Ability",35,20]]),
  SBI_PO:prelim("SBI_PO","SBI Probationary Officer · Preliminary (CRPD/PO/2026-27/09)",
    "https://www.careerpower.in/blog/wp-content/uploads/2026/06/18113000/PO.pdf",
    [["English Language",40,20],["Quantitative Aptitude",30,20],["Reasoning Ability",30,20]]),
  LIC_AAO:prelim("LIC_AAO","LIC AAO Generalist · Preliminary",
    "https://licindia.in/documents/d/guest/aao-generalist-notification-2025-final",
    [["Reasoning Ability",35,20],["Quantitative Aptitude",35,20],["English Language (qualifying only)",30,20,true]],0),
};

export const keralaDegreePrelim: PatternPart = {
  code: "DEGREE_PRELIM", name: "Kerala PSC degree-level common preliminary examination",
  durationMinutes: 75, totalQuestions: 100, totalMarks: 100, verified: true,
  sourceUrl: "https://keralapsc.gov.in/sites/default/files/inline-files/degree_level_preliminary_revised%202026.pdf",
  sections: keralaDegreeSections.map(([name, count]) => ({
    name, subjectCode: "PRACTICE_KERALA_PSC", questionCount: count, mcqCount: count,
    marksPerQuestion: 1, negativeMarks: 1 / 3, totalMarks: count,
  })),
};

export function supportsFullPaper(part: PatternPart | null | undefined, examCode?: string): part is PatternPart {
  if (!part?.verified || !part.sourceUrl || !part.durationMinutes || !part.sections.length) return false;
  if (!Number.isSafeInteger(part.durationMinutes) || part.durationMinutes < 1 || !Number.isSafeInteger(part.totalQuestions) || part.totalQuestions < 1) return false;
  if (part.blocks && (!part.blocks.every(b => Number.isSafeInteger(b.minutes*60) && b.minutes > 0 && Number.isSafeInteger(b.questions) && b.questions > 0) ||
      part.blocks.reduce((n,b) => n+b.questions,0) !== part.totalQuestions ||
      part.blocks.reduce((n,b) => n+b.minutes*60,0) !== part.durationMinutes*60)) return false;
  if (new Set(part.sections.map(s=>s.name)).size !== part.sections.length) return false;
  // CAT's stored split omits type-in answers and their distinct marking.
  if (examCode === "GATE_CS" && (!part.sections.some(s => s.numericalCount) || !part.sections.some(s => s.multiCount))) return false;
  if (examCode === "JEE_ADVANCED" && !part.sections.some(s => s.partialCredit)) return false;
  if (examCode === "SSC_CGL" && part.code === "TIER_2_PAPER_1") return false;
  if (examCode === "CAT" && !part.sections.some(section => section.numericalCount)) return false;
  return part.sections.every(section => !!section.subjectCode && section.questionCount > 0 &&
    [section.mcqCount ?? 0,section.numericalCount ?? 0,section.multiCount ?? 0].every(n=>Number.isSafeInteger(n) && n>=0) &&
    (section.options === undefined || section.options===4 || section.options===5) &&
    (section.totalMarks === undefined || Math.abs(section.totalMarks-section.questionCount*section.marksPerQuestion)<.001) &&
    section.marksPerQuestion > 0 && section.negativeMarks >= 0 &&
    (!section.partialCredit || (section.multiCount === section.questionCount && section.marksPerQuestion === 4)) &&
    (!section.sharedStem || (section.numericalCount === 2 && section.questionCount === 2)) &&
    (!section.response || (section.questionCount===1 && section.negativeMarks===0)) &&
    questionQuotas(section).reduce((n,[,count])=>n+count,0) === section.questionCount) &&
    part.sections.reduce((n, s) => n + s.questionCount, 0) === part.totalQuestions &&
    part.totalMarks > 0 && Math.abs(part.sections.reduce((n, s) => s.qualifyingOnly ? n : n + s.questionCount * s.marksPerQuestion, 0) - part.totalMarks) < .001;
}

export type ExamPattern = {
  parts: PatternPart[];
  note?: string;
};

function asNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function readExamPattern(value: unknown): ExamPattern | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as { parts?: unknown; note?: unknown };
  if (!Array.isArray(raw.parts)) return null;
  const parts: PatternPart[] = [];
  for (const entry of raw.parts) {
    if (!entry || typeof entry !== "object") continue;
    const part = entry as Record<string, unknown>;
    if (typeof part.code !== "string" || typeof part.name !== "string") continue;
    const sections: PatternSection[] = Array.isArray(part.sections)
      ? part.sections.flatMap((section) => {
          if (!section || typeof section !== "object") return [];
          const row = section as Record<string, unknown>;
          if (typeof row.name !== "string") return [];
          return [{
            name: row.name,
            ...(row.response==="DRAWING" || row.response==="WRITTEN" ? {response:row.response as PatternSection["response"]} : {}),
            subjectCode: typeof row.subjectCode === "string" ? row.subjectCode : undefined,
            questionCount: asNumber(row.questionCount),
            mcqCount: typeof row.mcqCount === "number" ? row.mcqCount : undefined,
            numericalCount: typeof row.numericalCount === "number" ? row.numericalCount : undefined,
            ...(typeof row.multiCount === "number" ? {multiCount:row.multiCount} : {}),
            ...(row.partialCredit === true ? {partialCredit:true} : {}),
            ...(row.sharedStem === true ? {sharedStem:true} : {}),
            marksPerQuestion: asNumber(row.marksPerQuestion),
            negativeMarks: ["PRELIMS_GS1", "PRELIMS_CSAT", "PAPER_1_MATHS", "PAPER_2_GAT"].includes(String(part.code)) ? asNumber(row.marksPerQuestion) / 3 : asNumber(row.negativeMarks),
            totalMarks: typeof row.totalMarks === "number" ? row.totalMarks : undefined,
            ...(typeof row.scope==="string" ? {scope:row.scope} : {}),
            ...(row.qualifyingOnly === true ? {qualifyingOnly:true} : {}),
            ...(typeof row.options==="number" ? {options:row.options} : {}),
            note: typeof row.note === "string" ? row.note : undefined,
          }];
        })
      : [];
    parts.push({
      code: part.code,
      name: part.name,
      description: typeof part.description === "string" ? part.description : undefined,
      durationMinutes: asNumber(part.durationMinutes),
      totalQuestions: asNumber(part.totalQuestions),
      totalMarks: asNumber(part.totalMarks),
      sections,
      verified: part.verified === true,
      ...(part.blocks === undefined ? {} : {blocks: Array.isArray(part.blocks) ? part.blocks.map(b=>({minutes:asNumber(b?.minutes),questions:asNumber(b?.questions)})) : []}),
      sourceUrl: typeof part.sourceUrl === "string" ? part.sourceUrl : undefined,
    });
  }
  if (parts.length === 1 && parts[0].code === "DAILY_PRACTICE" && parts[0].sections[0]?.subjectCode === "PRACTICE_KERALA_PSC") return {parts:[keralaDegreePrelim]};
  if (!parts.length) return null;
  return { parts, note: typeof raw.note === "string" ? raw.note : undefined };
}

// Apply reviewed directory papers to existing targets too, including those saved
// before a format was available. Never use a legacy generic practice placeholder.
export function examPattern(code:string, value:unknown): ExamPattern | null {
  const reviewed=reviewedParts(code);
  if (reviewed) return {parts:reviewed};
  const saved=readExamPattern(value);
  const defaults=directoryDefaultParts(code);
  if (defaults.length) return {parts:defaults};
  if (code === "GATE_CS") return {parts:[gateCs],note:gateCs.description};
  if (code === "JEE_ADVANCED") return {parts:jeeAdvanced,note:"Both papers are compulsory. The 2026 papers total 360 marks."};
  if (code === "NIFT_ENTRANCE") {
    const design = saved?.parts.filter(part => part.code === "BDES") ?? [];
    return { parts: [...design, niftBfTech], note: "B.F.Tech has two timed GAT sections. B.Des also requires the Creative Ability Test." };
  }
  const parts=saved?.parts.filter(part=>part.code!=="DAILY_PRACTICE");
  return parts?.length ? {...saved,parts} : null;
}

export function findExamPart(pattern: ExamPattern | null, code?: string | null): PatternPart | null {
  if (!pattern?.parts.length) return null;
  if (!code) return pattern.parts[0];
  return pattern.parts.find((part) => part.code === code) ?? null;
}

export function partLabel(part: PatternPart | null | undefined) {
  return part ? part.name : "Official pattern";
}

export function sectionMarkLabel(section: PatternSection) {
  if (typeof section.totalMarks === "number" && section.totalMarks > 0) {
    return `${section.totalMarks} marks`;
  }
  if (section.marksPerQuestion > 0) {
    return `+${section.marksPerQuestion} / −${section.negativeMarks}`;
  }
  return "variable marking";
}

export function questionQuotas(section: PatternSection) {
  return [
    ["NUMERICAL", section.numericalCount ?? 0],
    ["SINGLE_CHOICE", section.mcqCount ?? 0],
    ["MULTIPLE_CHOICE", section.multiCount ?? 0],
    ["WRITTEN", section.response==="WRITTEN" ? 1 : 0],
    ["DRAWING", section.response==="DRAWING" ? 1 : 0],
  ] as const;
}

export function sectionRange(section: PatternSection) {
  if (section.response) return section.response==="DRAWING" ? "1 photo submission" : "1 written answer";
  const parts: string[] = [];
  if (section.multiCount) parts.push(`${section.multiCount} multiple-select`);
  if (section.mcqCount) parts.push(`${section.mcqCount} MCQ`);
  if (section.numericalCount) parts.push(`${section.numericalCount} numerical`);
  return parts.length ? parts.join(" + ") : `${section.questionCount} questions`;
}

export function matchesOfficialPaper(paper:{questionIds:string[];durationMinutes:number;configSnapshot:unknown}, part:PatternPart|null, examCode:string) {
  if (!supportsFullPaper(part,examCode)) return false;
  const snapshot=paper.configSnapshot as {formatVersion?:number;mode?:string;blocks?:PatternPart["blocks"];officialMarks?:number;partCode?:string;sectionCoverage?:{name:string;selected:number}[]} | null;
  return snapshot?.formatVersion===2 && snapshot.mode==="FULL_MOCK" && snapshot.partCode===part.code &&
    paper.questionIds.length===part.totalQuestions && paper.durationMinutes===part.durationMinutes &&
    snapshot.officialMarks===part.totalMarks && Array.isArray(snapshot.sectionCoverage) &&
    snapshot.blocks?.length===part.blocks?.length &&
    (!part.blocks || part.blocks.every((b,i)=>snapshot.blocks?.[i]?.minutes===b.minutes && snapshot.blocks[i].questions===b.questions)) &&
    part.sections.every(section=>snapshot.sectionCoverage!.some(c=>c.name===section.name && c.selected===section.questionCount));
}
