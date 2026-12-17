import type { PatternPart, PatternSection } from "./patterns";

function section(name:string, subjectCode:string, questionCount:number, totalMarks:number,
  scope:string, kind:"MCQ"|"NUMBER"|"MULTI"|"DRAWING"|"WRITTEN", negativeMarks=0): PatternSection {
  return {
    name, subjectCode, questionCount, totalMarks, scope, negativeMarks, marksPerQuestion:totalMarks/questionCount,
    ...(kind==="MCQ" ? {mcqCount:questionCount} : kind==="NUMBER" ? {numericalCount:questionCount} :
      kind==="MULTI" ? {multiCount:questionCount, partialCredit:true} : {response:kind}),
  };
}

const english="ENGLISH", reasoning="LOGICAL_REASONING", maths="QUANTITATIVE_APTITUDE", design="DESIGN_APTITUDE";

// IIM CAT does not promise a fixed MCQ / TITA distribution across slots.
const cat: PatternPart = {
  code:"PAPER", name:"CAT · 2026 Slot 1 practice", durationMinutes:120, totalQuestions:68, totalMarks:204,
  verified:true, sourceUrl:"https://cracku.in/cat-2026-slot-1-question-paper-solved",
  description:"Based on a reconstruction of CAT 2026 Slot 1. The mix can vary by slot. Type in the answer (TITA) questions have no penalty.",
  blocks:[24,22,22].map(questions=>({questions,minutes:40})),
  sections:[
    section("VARC · MCQ",english,18,54,"Verbal ability and reading comprehension. Include the original passage needed to infer meaning, tone or argument.","MCQ",1),
    section("VARC · TITA",english,6,18,"Verbal ability. Number the sentences and ask for the odd sentence number or the unique sequence of digits in paragraph order.","NUMBER"),
    section("DILR · MCQ",reasoning,11,33,"Data interpretation and logical reasoning. Include all constraints, data and tables for each case.","MCQ",1),
    section("DILR · TITA",reasoning,11,33,"Self-contained arrangements, data tables and logical puzzles with a unique numerical result.","NUMBER"),
    section("QA · MCQ",maths,14,42,"Quantitative ability including arithmetic, algebra, geometry, modern maths and number theory.","MCQ",1),
    section("QA · TITA",maths,8,24,"Quantitative ability. Require a unique numeric answer from algebra, arithmetic, geometry or number theory.","NUMBER"),
  ],
};

const ibpsSource="https://www.ibps.in/wp-content/uploads/Detailed-Notification_CRP-PO-XVI_Final_V1_30.06.2026.pdf";
function bank(name:string, subject:string, count:number, marks:number, scope:string) {
  return {...section(name,subject,count,marks,scope,"MCQ",marks/count/4),options:5};
}
const bankNote="Practice scoring divides each objective section’s published marks equally. Wrong answers lose ¼ of the question’s marks.";
const prelims: PatternPart = {
  code:"PRELIMS", name:"IBPS PO · Preliminary examination", durationMinutes:60, totalQuestions:100, totalMarks:100,
  verified:true, sourceUrl:ibpsSource, description:bankNote, blocks:[30,35,35].map(questions=>({questions,minutes:20})),
  sections:[
    bank("English language",english,30,30,"English comprehension, grammar, cloze and vocabulary with all required passages."),
    bank("Quantitative aptitude",maths,35,30,"Arithmetic, data interpretation, approximation, series and equations."),
    bank("Reasoning ability",reasoning,35,40,"Arrangements, directions, inequalities, syllogisms, coding and puzzles."),
  ],
};
const mains: PatternPart = {
  code:"MAINS", name:"IBPS PO · Main examination", durationMinutes:190, totalQuestions:172, totalMarks:225,
  verified:true, sourceUrl:ibpsSource, description:bankNote+" EVA estimates the combined 25 descriptive marks using 15 for the essay and 10 for comprehension.",
  blocks:[{questions:40,minutes:45},{questions:50,minutes:35},{questions:40,minutes:35},{questions:40,minutes:45},{questions:2,minutes:30}],
  sections:[
    bank("Reasoning",reasoning,40,60,"Advanced logical and critical reasoning, analytical puzzles and data sufficiency."),
    bank("General, economy and banking awareness","GENERAL_AWARENESS",50,60,"Indian economy, banking, digital and financial awareness, RBI circulars and financial inclusion. Use verifiable, dated facts."),
    bank("English language",english,40,20,"Advanced English comprehension, inference, grammar and context. Include source passage where needed."),
    bank("Data analysis and interpretation",maths,40,60,"Advanced caselets, tables, charts, quantitative analysis and interpretation. Include all data."),
    section("Essay",english,1,15,"One English essay on an economic or social issue, trends in banking or technology, current events or ethics. Give a clear writing task.","WRITTEN"),
    section("Comprehension",english,1,10,"Supply an original English passage on banking, technology, social issues or ethics and a written comprehension task based on it.","WRITTEN"),
  ],
};

const uceed: PatternPart = {
  code:"FULL", name:"UCEED · Parts A and B", durationMinutes:180, totalQuestions:59, totalMarks:300,
  verified:true, sourceUrl:"https://www.uceed.iitb.ac.in/2027/question-paper.html",
  description:"Part A has numerical, multiple-select and single-choice questions. Draw both Part B answers on paper and upload photos for EVA’s estimated marks.",
  blocks:[{questions:57,minutes:120},{questions:2,minutes:60}],
  sections:[
    section("A1 · NAT",design,14,56,"Numerical answer type. Visualisation, spatial ability, counting and analytical design problems.","NUMBER"),
    section("A2 · MSQ",design,15,60,"Multiple-select design questions on observation, spatial reasoning, environment, society and practical design.","MULTI",1),
    section("A3 · MCQ",design,28,84,"Design sensitivity, visualisation, language, creativity, analytical and logical reasoning.","MCQ",0.71),
    section("B1 · Sketching",design,1,50,"A single freehand scene sketch. Assess perspective, composition, people, objects, proportion and line quality.","DRAWING"),
    section("B2 · Design aptitude",design,1,50,"Ask for an annotated drawing of a practical, empathetic and original solution to a specific user problem.","DRAWING"),
  ],
};

const nata: PatternPart = {
  code:"FULL", name:"NATA · Parts A and B", durationMinutes:180, totalQuestions:53, totalMarks:200,
  verified:true, sourceUrl:"https://www.nata.in/assets/pdf/Final-NATA-BROCHURE-2026.pdf",
  description:"Upload photos of your two drawings and model for estimated marks. Part B gives 108 seconds per question. Practice adapts difficulty locally and divides 120 marks equally across 50 questions. Official adaptive scores may differ.",
  blocks:[{questions:3,minutes:90},...Array.from({length:50},()=>({questions:1,minutes:108/60}))],
  sections:[
    section("A1 · Composition and colour",design,1,25,"Compose a coloured arrangement with given shapes or objects. Assess colour balance, proportion and composition.","DRAWING"),
    section("A2 · Sketching and composition",design,1,25,"A black and white architectural scene. Assess scale, perspective, proportion, texture, light and shadow.","DRAWING"),
    section("A3 · 3D composition",design,1,30,"Build a physical 3D composition from specified common kit materials. Describe the pieces. Request one photograph showing form, balance and spatial relationships.","DRAWING"),
    section("B · MCQ",design,42,100.8,"Architecture and design awareness, visual and spatial reasoning, patterns, language, logical reasoning, numerical ability and design thinking.","MCQ"),
    section("B · NCQ",design,8,19.2,"No-choice numeric entry. Test spatial and numerical ability in architectural contexts. Require a unique numeric value.","NUMBER"),
  ],
};

export const additionalPapers = { CAT:[cat], IBPS_PO:[prelims,mains], UCEED:[uceed], NATA:[nata] } satisfies Record<string,PatternPart[]>;

export function reviewedParts(code:string):PatternPart[]|undefined {
  return Object.prototype.hasOwnProperty.call(additionalPapers,code) ? additionalPapers[code as keyof typeof additionalPapers] : undefined;
}
