import { StudioHero } from "@/components/platform/app/StudioLayout";
import { DreamBoard } from "@/components/platform/app/DreamBoard";
import type { DreamAction } from "@/components/platform/app/DreamDialogs";
import { dreamEditorData } from "@/server/actions/studio-dreams";
import { canonicalExamCode } from "@/shared/exam-directory";
export const metadata = { title: "Dream Book" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    add?: string;
    focus?: string;
    edit?: string;
    plan?: string;
    goal?: string;
  }>;
}) {
  const [data, q] = await Promise.all([dreamEditorData(), searchParams]);
  const code = canonicalExamCode(q.plan || q.edit || q.goal || "");
  const dream = data.book.dreams.find((d) => d.code === code);
  const initial: DreamAction | null = dream
    ? { code, mode: q.plan && !dream.exam.guideOnly ? "plan" : "edit" }
    : q.add || data.book.options.some((e) => canonicalExamCode(e.code) === code)
      ? { mode: "add", code, focusOnSave:q.focus==="1" }
      : null;
  return (
    <div className="studio-stack">
      <StudioHero
        title="My"
        accent="dreams"
        art="summit"
        description="Choose where you want to go and build a study week around it."
      />
      <DreamBoard data={data} initial={initial} />
    </div>
  );
}
