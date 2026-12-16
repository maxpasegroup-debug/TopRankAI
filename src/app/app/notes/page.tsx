import { ManageItems } from "@/components/platform/app/ManageItems";
import { lockedFeature } from "@/components/platform/app/SubscriptionPanel";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GoalPicker } from "@/components/platform/app/StudioLayout";
import { officialSyllabus } from "@/server/platform/official-syllabus";
import { prisma } from "@/server/db";
import { requireStudyUser } from "@/server/platform/study-access";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { EvaPortrait } from "@/components/eva/eva-companion";
import { StudyNotes } from "@/components/platform/StudyNotes";
import { QuestionNoteActions } from "@/components/platform/app/QuestionNoteActions";
import { pageWindow } from "@/shared/page-window";

export const metadata = { title: "Notes" };

export default async function NotesPage({ searchParams }: { searchParams: Promise<{ note?: string; page?: string }> }) {
  const locked = await lockedFeature("Notes");
  if (locked) return locked;
  const user = await requireStudyUser();
  const params = await searchParams;
  if (params.note) {
    const note = await prisma.learnerExamNote.findFirst({ where: { id: params.note, userId: user.id } });
    if (!note) notFound();
    return <section className="studio-panel studio-stack exam-note-reader">
      <Link href="/app/notes" className="tp-btn tp-btn-ghost tp-btn-sm">Back to Notes</Link>
      <div><span className="tp-pill tp-pill-brand"><EvaPortrait decorative /> EVA-generated</span>
        <h1>{note.topic}</h1><p className="tp-muted">{note.paperTitle}</p></div>
      <blockquote>{note.stem}</blockquote>
      <StudyNotes content={note.content} />
      <QuestionNoteActions source={note.source} questionId={note.questionId} note={{ id: note.id, version: note.version }} library />
    </section>;
  }
  const book=await getDreamBook(user.id);
  const where = { userId: user.id,examId:book.active?.exam.id ?? "" };
  const count=await prisma.learnerExamNote.count({where});
  const pages = Math.max(1, Math.ceil(count / 20));
  const page = Math.max(1, Math.min(pages, parseInt(params.page || "1", 10) || 1));
  const notes = await prisma.learnerExamNote.findMany({
    where, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: (page - 1) * 20, take: 20,
    select: { id: true, topic: true, examName: true, stem: true, updatedAt: true },
  });
  const source=book.active && await officialSyllabus(book.active.exam.code,book.active.exam.id);
  return <div className="studio-stack">
    <header className="tp-page-head"><div><h1>Notes</h1><p>Review the questions you saved.</p></div><GoalPicker book={book} /></header>
    {notes.length ? <ManageItems key={where.examId + "/" + page} scope={{kind:"notes", examId:where.examId, examName:notes[0].examName}} items={notes.map(n => ({ id:n.id, label:n.topic, content: (
      <Link className="studio-panel exam-note-card" key={n.id} href={"/app/notes?note=" + n.id}>
        <small>{n.examName} · {n.updatedAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: book.timezone })}</small>
        <h2>{n.topic}</h2><p>{n.stem}</p>
      </Link>) }))} /> : <section className="studio-panel exam-note-empty">
      <EvaPortrait /><h2>Your first note starts with a question</h2>
      <p>After an exam, choose a question in your results and select <strong>Generate notes</strong>.</p>
      <Link className="tp-btn tp-btn-soft" href="/app/training?view=history">Open training history</Link>
    </section>}
    {pages > 1 && <nav className="tp-row tp-gap-8" aria-label="Notes pages">{pageWindow(page,pages).map((p,i) => typeof p === "number"
      ? <Link key={p} className="tp-btn tp-btn-soft tp-btn-sm" href={"/app/notes?page=" + p} aria-current={p === page ? "page" : undefined}>{p}</Link>
      : <span key={"gap"+i}>…</span>)}</nav>}
    {source && <section className="studio-panel studio-stack"><h2>{source.label.includes("publish") ? "Official exam pattern" : "Official syllabus"}</h2>
      <p>{source.label}</p>
      <div className="tp-row tp-wrap tp-gap-8"><a className="tp-btn tp-btn-ghost tp-btn-sm" href={source.url} target="_blank" rel="noopener noreferrer">Open official document ↗</a></div>
    </section>}
  </div>;
}
