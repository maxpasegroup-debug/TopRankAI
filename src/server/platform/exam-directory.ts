import { cache } from "react";
import { directoryCategories } from "@/data/exam-directory";
import { buildExamDirectory, canonicalExamCode } from "@/shared/exam-directory";
import { getPublicCatalogue } from "./public";

export const getExamDirectory = cache(async () => {
  const catalogue = await getPublicCatalogue();
  const exams = buildExamDirectory(catalogue.exams);
  return {
    exams,
    categories: directoryCategories.map(category => ({ ...category, count: exams.filter(exam => exam.category === category.slug).length })).filter(category => category.count),
    states: [...new Set(exams.flatMap(exam => exam.state ? [exam.state] : []))].sort(),
  };
});
export const getDirectoryExam = cache(async (code: string) => (await getExamDirectory()).exams.find(exam => exam.code === canonicalExamCode(code)) ?? null);
