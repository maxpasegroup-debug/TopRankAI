"use server";
import { redirect } from "next/navigation";
import { requireStudyUser } from "@/server/platform/study-access";
import { getDreamBook } from "@/server/platform/studio-dreams";
import { prepareFocusExam } from "@/server/platform/studio-training";

export async function startFocusedSession(form: FormData) {
  const user = await requireStudyUser();
  const dream = (await getDreamBook(user.id)).active,
    kind = form.get("kind");
  if (
    !dream?.target ||
    dream.code !== form.get("code") ||
    (kind !== "weakness" && kind !== "revision")
  )
    redirect("/app/training");
  const id = await prepareFocusExam(user.id, dream.target, kind, String(form.get("sourceId") ?? ""));
  redirect(id ? "/app/daily/" + id : "/app/training");
}
