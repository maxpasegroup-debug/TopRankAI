"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deleteQuestionNote, writeQuestionNote } from "@/server/actions/question-notes";
import { activityPrices } from "@/shared/activity-prices";
import { toast, confirmAction } from "../AppToaster";

type NoteRef = { id: string; version: number };
export function QuestionNoteActions({ source, questionId, note, library = false }: {
  source: string; questionId: string; note?: NoteRef; library?: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const price = activityPrices.note + " credit";
  const href = note && "/app/notes?note=" + note.id;
  async function write() {
    if (!await confirmAction({
      title: note ? "Regenerate these notes?" : "Generate notes with EVA?",
      description: note ? "EVA will replace this note using the original exam question." : "EVA will explain this question and save the result in Notes.",
      confirmLabel: "Spend " + price,
    })) return;
    start(async () => {
      try {
        const result = await writeQuestionNote({ source, questionId, previous: note, confirmation:crypto.randomUUID() });
        if (!result.id) { toast.error(result.error || "Please reopen this note."); return; }
        toast.success(note ? "Notes updated." : "Saved to Notes.");
        router.push("/app/notes?note=" + result.id);
        router.refresh();
      } catch { toast.error("Couldn’t confirm the update. Check Notes before retrying."); }
    });
  }
  async function remove() {
    if (!note || !await confirmAction({ title: "Delete this note?", description: "This permanently removes the saved note from your library.", confirmLabel: "Delete note", tone: "danger" })) return;
    start(async () => {
      try {
        const result = await deleteQuestionNote(note.id);
        if (result.error) { toast.error(result.error); return; }
        toast.success("Note deleted."); router.replace("/app/notes"); router.refresh();
      } catch { toast.error("Couldn’t delete the note. Please try again."); }
    });
  }
  if (note && !library) return <Link className="tp-btn tp-btn-soft tp-btn-sm" href={href!}>Open saved note</Link>;
  return <div className="tp-row tp-gap-8 tp-wrap exam-note-actions">
    <button className="tp-btn tp-btn-soft tp-btn-sm" onClick={write} disabled={pending}>
      {pending ? "Working…" : (note ? "Regenerate notes" : "Generate notes") + " · " + price}
    </button>
    {note && <>
      <Link className="tp-btn tp-btn-sm" href={"/app/eva?chat=" + note.id}>Ask EVA</Link>
      <button className="tp-btn tp-btn-ghost tp-btn-sm" disabled={pending} onClick={remove}>Delete</button>
    </>}
  </div>;
}
