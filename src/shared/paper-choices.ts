export type StudyPaper = {
  code: string; name: string; sectionNames: string[];
  durationMinutes: number; totalQuestions: number; totalMarks: number; verified: boolean;
};
export type StudyExam = {
  id: string; code: string; name: string; shortName: string | null; guideOnly: boolean; officialUrl?: string;
  subjectNames: string[]; dailyTestQuestions: number; dailyTestMinutes: number; parts: StudyPaper[];
};
export type StudyGroup = { name: string; slug: string; exams: StudyExam[] };

type Paper = { code: string };
type Selection = { partCodes?: string[]; partCode?: string };

// These rules apply to the published blueprints. SSC's additional papers depend on the post.
export function requiredPapers(exam: string, papers: Paper[]) {
  if (papers.length === 1 || ["JEE_ADVANCED", "NDA", "UPSC_NDA", "UPSC_CSE", "IBPS_PO"].includes(exam))
    return papers.map(paper => paper.code);
  if (exam === "SSC_CGL")
    return papers.filter(paper => ["TIER_1", "TIER_2_PAPER_1"].includes(paper.code)).map(paper => paper.code);
  return [];
}

export function singlePaperChoice(exam:string) {
  return ["UGC_NET", "AISSEE", "ICAR_AIEEA_PG", "ICAR_AICE_PHD"].includes(exam);
}

export function choiceLabel(exam: string) {
  if (exam === "AISSEE") return "Entrance class";
  if (singlePaperChoice(exam)) return "Exam subject";
  if (exam === "AIIMS_NORCET") return "Exam stages";
  if (exam === "SSC_CGL") return "Additional papers";
  return "Exam papers";
}

export function choiceMessage(exam: string) {
  if (exam === "AISSEE") return "Select Class VI or Class IX.";
  if (singlePaperChoice(exam)) return "Choose one exam subject.";
  if (exam === "CUET" || exam === "CUET_UG") return "Choose between one and five CUET papers.";
  if (exam === "AIIMS_NORCET") return "Choose at least one NORCET stage.";
  return "Choose the papers you want to practise.";
}

export function requiresSelection(exam:string, papers:Paper[]) {
  return singlePaperChoice(exam) || (papers.length > 0 && requiredPapers(exam,papers).length === 0);
}

export function selectedPapers<T extends Paper>(exam: string, papers: T[], selection: Selection): T[] {
  // Only compulsory papers are implicit. A catalogue's sort order is never a learner's choice.
  const requested = selection.partCodes ?? (selection.partCode ? [selection.partCode] : []);
  if (singlePaperChoice(exam) && requested.length !== 1) return [];
  const codes = new Set([...requiredPapers(exam, papers), ...requested]);
  return papers.filter(paper => codes.has(paper.code));
}

export function validPaperCodes(exam: string, papers: Paper[], selection: Selection) {
  const requested = selection.partCodes ?? (selection.partCode ? [selection.partCode] : []);
  if (new Set(requested).size !== requested.length) return null;
  if ((exam === "CUET" || exam === "CUET_UG") && requested.length > 5) return null;
  if (singlePaperChoice(exam) && requested.length!==1) return null;
  if (requested.some(code => !papers.some(paper => paper.code === code))) return null;
  const result = selectedPapers(exam, papers, selection).map(paper => paper.code);
  return papers.length && !result.length ? null : result;
}

export function guideId(code: string) { return "guide:" + code; }
