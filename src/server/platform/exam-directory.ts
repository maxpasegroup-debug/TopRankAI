import { cache } from "react";
import { directoryCategories } from "@/data/exam-directory";
import { buildExamDirectory, canonicalExamCode } from "@/shared/exam-directory";
import { getPublicCatalogue } from "./public";

export const getExamDirectory = cache(async () => {
  const catalogue = await getPublicCatalogue();
  const exams = buildExamDirectory(catalogue.exams);
  const counts = new Map<string, number>();
  const states = new Set<string>();
  for (const exam of exams) {
    counts.set(exam.category, (counts.get(exam.category) ?? 0) + 1);
    if (exam.state) states.add(exam.state);
  }
  return {
    exams,
    categories: directoryCategories.map(category => ({ ...category, count: counts.get(category.slug) ?? 0 })).filter(category => category.count),
    states: [...states].sort(),
  };
});
export const getDirectoryExam = cache(async (code: string) => (await getExamDirectory()).exams.find(exam => exam.code === canonicalExamCode(code)) ?? null);
