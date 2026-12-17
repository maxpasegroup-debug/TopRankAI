import type { PatternPart, PatternSection } from "./patterns";

// Use a specific published sitting. These distributions can change between papers.
type Kind = "MCQ" | "MSQ" | "NAT";
function group(subjectCode:string, name:string, kind:Kind, count:number, marks:number, penalty:number, scope:string): PatternSection {
  return {
    name, subjectCode, questionCount:count, marksPerQuestion:marks, negativeMarks:penalty,
    totalMarks:count * marks, scope,
    ...(kind === "MCQ" ? {mcqCount:count} : kind === "MSQ" ? {multiCount:count} : {numericalCount:count}),
  };
}

// GATE 2026 CS-1 master question paper and final answer key. General aptitude
// 15 marks, engineering mathematics 13 marks and computer science 72 marks.
const subjects = {
  GA: ["QUANTITATIVE_APTITUDE","General aptitude","Verbal, quantitative, spatial or analytical aptitude."],
  MA: ["ENGINEERING_MATHEMATICS","Engineering mathematics","Discrete mathematics, linear algebra, calculus, probability and statistics."],
  CS: ["COMPUTER_AWARENESS","Computer science","Digital logic, architecture, algorithms, programming, data structures, theory of computation, compilers, operating systems, databases and networks."],
} as const;
function gateSection(subject:keyof typeof subjects, kind:Kind, count:number, marks:number) {
  const [code, title, syllabus] = subjects[subject];
  return group(code, title + " · " + kind + " · " + marks + (marks === 1 ? " mark" : " marks"),
    kind, count, marks, kind === "MCQ" ? marks / 3 : 0,
    "GATE CS-1. " + syllabus + (kind === "NAT" ? " Require an exact numerical answer without a rounding interval." : ""));
}
export const gateCs: PatternPart = {
  code:"PAPER", name:"GATE CS · 2026 CS-1 format", verified:true,
  sourceUrl:"https://gate2026.iitg.ac.in/doc/download/2026/Keys/CS1_Keys.pdf",
  description:"65 questions. Only single-choice questions carry a penalty. Multiple-select questions require a complete answer.",
  durationMinutes:180, totalMarks:100, totalQuestions:65,
  sections:[
    gateSection("GA","MCQ",5,1), gateSection("GA","MCQ",5,2),
    gateSection("MA","MCQ",3,1), gateSection("CS","MCQ",5,1),
    gateSection("MA","MSQ",1,1), gateSection("CS","MSQ",12,1),
    gateSection("MA","NAT",1,1), gateSection("CS","NAT",3,1),
    gateSection("MA","MCQ",1,2), gateSection("CS","MCQ",9,2),
    gateSection("MA","MSQ",1,2), gateSection("CS","MSQ",10,2),
    gateSection("MA","NAT",2,2), gateSection("CS","NAT",7,2),
  ],
};

export const jeeAdvanced: PatternPart[] = [1,2].map(paper => ({
  code: "PAPER_" + paper, name: "JEE Advanced · 2026 Paper " + paper, verified:true,
  sourceUrl: "https://jeeadv.ac.in/past_qps/2026_" + paper + "_English.pdf",
  durationMinutes:180, totalMarks:180, totalQuestions:paper===1 ? 48 : 54,
  sections:["Physics","Chemistry","Mathematics"].flatMap(subject => {
    const code = subject.toUpperCase();
    const scope = "JEE Advanced 2026 " + subject + " syllabus. ";
    const numeric = scope + "Use a unique exact numerical answer with at most two decimal places.";
    const size = paper===1 ? 4 : 5;
    return [
      group(code,subject+" · Single correct","MCQ",4,3,1,scope),
      {...group(code,subject+" · One or more correct","MSQ",size,4,1,scope), partialCredit:true},
      group(code,subject+" · Numerical","NAT",size,4,0,numeric),
      ...(paper===1 ? [
        group(code,subject+" · Matching lists","MCQ",4,4,1,scope+
          "Each question must contain List-I with four entries (P,Q,R,S) and List-II with five entries (1,2,3,4,5). Supply four possible matching combinations and exactly one correct combination."),
      ] : [1,2].map(pair=>({
        ...group(code,subject+" · Passage "+pair,"NAT",2,2,0,numeric),
        sharedStem:true,
      }))),
    ];
  }),
}));
