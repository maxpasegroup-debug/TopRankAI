import { ExamDates } from "@/components/platform/ExamDates";
import { PublicShell } from "@/components/platform/PublicShell";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Official exam dates",
  description: "Find upcoming exams by month, check the dates for your paper and open the original notice from the exam authority.",
};

export default async function ExamDatesPage({ searchParams }: {
  searchParams: Promise<{ q?: string | string[]; month?: string | string[] }>;
}) {
  const { q, month } = await searchParams;
  return (
    <PublicShell>
      <ExamDates
        search={typeof q === "string" ? q.trim().slice(0, 80) : ""}
        month={typeof month === "string" ? month : ""}
      />
    </PublicShell>
  );
}
