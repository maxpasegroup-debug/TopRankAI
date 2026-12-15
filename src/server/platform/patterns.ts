export type PatternSection = {
  name: string;
  subjectCode?: string;
  questionCount: number;
  mcqCount?: number;
  numericalCount?: number;
  marksPerQuestion: number;
  negativeMarks: number;
  totalMarks?: number;
  note?: string;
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
};

// Source: Kerala PSC 2026 degree preliminary syllabus and May 2026 examination programme.
const keralaDegreeSections: [string, number][] = [
  ["History", 10], ["Geography", 5], ["Economics", 5], ["Civics", 5],
  ["Indian Constitution", 5], ["Arts, Literature, Culture and Sports", 10],
  ["Basics of Computer", 5], ["Science and Technology", 5],
  ["Simple Arithmetic, Mental Ability and Reasoning", 20], ["General English", 20], ["Regional Language", 10],
];
export function directoryDefaultParts(code: string): PatternPart[] {
  return code === "KERALA_PSC" ? [keralaDegreePrelim] : [];
}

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
  // CAT's stored split omits type-in answers and their distinct marking.
  if (examCode === "GATE_CS" && !part.sections.some(s => s.numericalCount)) return false;
  if (examCode === "SSC_CGL" && part.code === "TIER_2_PAPER_1") return false;
  if (examCode === "CAT" && !part.sections.some(section => section.numericalCount)) return false;
  return part.sections.every(section => !!section.subjectCode && section.questionCount > 0 &&
    section.marksPerQuestion > 0 && section.negativeMarks >= 0 &&
    (section.mcqCount ?? 0) + (section.numericalCount ?? 0) === section.questionCount) &&
    part.sections.reduce((n, s) => n + s.questionCount, 0) === part.totalQuestions &&
    Math.abs(part.sections.reduce((n, s) => n + s.questionCount * s.marksPerQuestion, 0) - part.totalMarks) < .001;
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
            subjectCode: typeof row.subjectCode === "string" ? row.subjectCode : undefined,
            questionCount: asNumber(row.questionCount),
            mcqCount: typeof row.mcqCount === "number" ? row.mcqCount : undefined,
            numericalCount: typeof row.numericalCount === "number" ? row.numericalCount : undefined,
            marksPerQuestion: asNumber(row.marksPerQuestion),
            negativeMarks: ["PRELIMS_GS1", "PRELIMS_CSAT", "PAPER_1_MATHS", "PAPER_2_GAT"].includes(String(part.code)) ? asNumber(row.marksPerQuestion) / 3 : asNumber(row.negativeMarks),
            totalMarks: typeof row.totalMarks === "number" ? row.totalMarks : undefined,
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
      sourceUrl: typeof part.sourceUrl === "string" ? part.sourceUrl : undefined,
    });
  }
  if (parts.length === 1 && parts[0].code === "DAILY_PRACTICE" && parts[0].sections[0]?.subjectCode === "PRACTICE_KERALA_PSC") return {parts:[keralaDegreePrelim]};
  if (!parts.length) return null;
  return { parts, note: typeof raw.note === "string" ? raw.note : undefined };
}

export function findExamPart(pattern: ExamPattern | null, code?: string | null): PatternPart | null {
  if (!pattern?.parts.length) return null;
  if (!code) return pattern.parts[0];
  return pattern.parts.find((part) => part.code === code) ?? pattern.parts[0];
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

export function sectionRange(section: PatternSection) {
  const parts: string[] = [];
  if (section.mcqCount) parts.push(`${section.mcqCount} MCQ`);
  if (section.numericalCount) parts.push(`${section.numericalCount} numerical`);
  return parts.length ? parts.join(" + ") : `${section.questionCount} questions`;
}

export function matchesOfficialPaper(paper:{questionIds:string[];durationMinutes:number;configSnapshot:unknown}, part:PatternPart|null, examCode:string) {
  if (!supportsFullPaper(part,examCode)) return false;
  const snapshot=paper.configSnapshot as {formatVersion?:number;mode?:string;officialMarks?:number;partCode?:string;sectionCoverage?:{name:string;selected:number}[]} | null;
  return snapshot?.formatVersion===2 && snapshot.mode==="FULL_MOCK" && snapshot.partCode===part.code &&
    paper.questionIds.length===part.totalQuestions && paper.durationMinutes===part.durationMinutes &&
    snapshot.officialMarks===part.totalMarks && Array.isArray(snapshot.sectionCoverage) &&
    part.sections.every(section=>snapshot.sectionCoverage!.some(c=>c.name===section.name && c.selected===section.questionCount));
}
