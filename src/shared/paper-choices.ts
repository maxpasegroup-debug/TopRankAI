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

export function selectedPapers<T extends Paper>(exam: string, papers: T[], selection: Selection): T[] {
  // No implicit class or subject for an older goal that predates paper selection.
  if (singlePaperChoice(exam) && !selection.partCodes?.length && !selection.partCode) return [];
  const codes = new Set([...requiredPapers(exam, papers), ...(selection.partCodes ?? [selection.partCode ?? papers[0]?.code])]);
  return papers.filter(paper => codes.has(paper.code));
}

export function validPaperCodes(exam: string, papers: Paper[], selection: Selection) {
  const requested = selection.partCodes ?? (selection.partCode ? [selection.partCode] : []);
  if (exam === "CUET" && requested.length > 5) return null;
  if (singlePaperChoice(exam) && requested.length!==1) return null;
  if (requested.some(code => !papers.some(paper => paper.code === code))) return null;
  const result = selectedPapers(exam, papers, selection).map(paper => paper.code);
  return papers.length && !result.length ? null : result;
}

export function guideId(code: string) { return "guide:" + code; }
