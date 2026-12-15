import { directoryCategories, directoryRecords, type DirectoryRecord } from "@/data/exam-directory";
import { directoryDefaultParts, supportsFullPaper } from "@/server/platform/patterns";
import type { PublicExam } from "@/server/platform/public";

export type DirectoryExam = DirectoryRecord & { categoryName: string; preparation: PublicExam | null };
export function hasCoaching(exam: DirectoryExam) {
  const parts = exam.preparation?.parts;
  return (parts?.length ? parts : directoryDefaultParts(exam.code)).some(p => supportsFullPaper(p,exam.code));
}
export type DirectoryFilters = { q?: string; category?: string; state?: string; mode?: string; page?: string };
const categoryAliases: Record<string, string> = {
  "civil-services-government": "civil-services-psc", "architecture-design": "design-architecture",
  "architecture-and-design": "design-architecture", "state-engineering-health": "state-entrance",
  "state-engineering-and-health": "state-entrance", "defence-public-safety": "defence",
  "central-recruitment-public-safety": "central-recruitment", "engineering": "engineering-technology",
  "medical": "medical-health", "university-admissions-science": "university-admissions",
};
export const canonicalExamCode = (code: string) => ({ UPSC_NDA: "NDA", UGC_JAM: "IIT_JAM", NEET_UG: "NEET", CUET_UG: "CUET" }[code.toUpperCase()] ?? code.toUpperCase());
export const canonicalCategory = (slug: string) => categoryAliases[slug] ?? slug;
export const examHref = (code: string) => `/exams/${canonicalExamCode(code).toLowerCase()}`;
const words = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/);

export function buildExamDirectory(published: PublicExam[]): DirectoryExam[] {
  const entries = new Map<string, DirectoryExam>();
  const categoryName = (slug: string) => directoryCategories.find(item => item.slug === slug)?.name ?? "Other examinations";
  for (const record of directoryRecords) entries.set(record.code, { ...record, categoryName: categoryName(record.category), preparation: null });
  for (const exam of published) {
    const code = canonicalExamCode(exam.code);
    const existing = entries.get(code);
    const category = existing?.category ?? canonicalCategory(exam.categorySlug ?? "engineering-technology");
    entries.set(code, {
      ...existing, code, name: exam.name, category, categoryName: categoryName(category),
      summary: exam.description ?? existing?.summary ?? "Explore the syllabus and daily preparation available for this exam.",
      authority: existing?.authority ?? "See the official examination bulletin",
      officialUrl: existing?.officialUrl ?? exam.officialUrl ?? "", kind: existing?.kind ?? "exam", preparation: exam,
    });
  }
  return [...entries.values()].sort((a,b) => a.name.localeCompare(b.name, "en-IN"));
}

export function filterExamDirectory(exams: DirectoryExam[], filters: DirectoryFilters, pageSize = 24) {
  const tokens = words(filters.q ?? "").filter(Boolean);
  const matching = exams.filter(exam => {
    if (filters.category && exam.category !== canonicalCategory(filters.category)) return false;
    if (filters.state && exam.state !== filters.state) return false;
    if (filters.mode === "preparation" && !hasCoaching(exam)) return false;
    const haystack = words([exam.code, exam.name, exam.categoryName, exam.state, ...(exam.aliases ?? []), ...(exam.preparation?.subjectNames ?? [])].join(" "));
    return tokens.every(token => haystack.some(word => word.startsWith(token)));
  });
  const pages = Math.max(1, Math.ceil(matching.length / pageSize));
  const requested = Number(filters.page ?? 1);
  const page = Number.isFinite(requested) ? Math.min(pages, Math.max(1, Math.floor(requested))) : 1;
  return { exams: matching.slice((page - 1) * pageSize, page * pageSize), total: matching.length, pages, page };
}

export function directoryHref(filters: DirectoryFilters, changes: DirectoryFilters = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, page: undefined, ...changes })) if (value) params.set(key, value);
  return `/exams${params.size ? `?${params}#results` : ""}`;
}

export function findRegistrationExam<T extends { code: string }>(groups: { exams: T[] }[], code?: string) {
  return code ? groups.flatMap(group => group.exams).find(exam => canonicalExamCode(exam.code) === canonicalExamCode(code)) : undefined;
}
