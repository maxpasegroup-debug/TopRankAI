import Link from "next/link";
import { notFound } from "next/navigation";
import { ExamGuideBody } from "@/components/platform/ExamGuideBody";
import { getDirectoryExam } from "@/server/platform/exam-directory";

export default async function WorkspaceExamGuide({ params }: { params: Promise<{ code: string }> }) {
  const exam = await getDirectoryExam((await params).code);
  if (!exam) notFound();
  return (
    <>
      <Link className="tp-text-link" href="/app/dream-book">Back to Dream Book</Link>
      <header className="tp-page-head mt-4">
        <div><p className="tp-eyebrow">{exam.categoryName}</p><h1>{exam.name}</h1><p>{exam.summary}</p></div>
      </header>
      <ExamGuideBody exam={exam} workspace />
    </>
  );
}
