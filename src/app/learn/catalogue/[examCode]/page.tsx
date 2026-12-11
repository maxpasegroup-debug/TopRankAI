import { redirect } from "next/navigation";

export default function LegacyStudyPage() {
  redirect("/app/notes");
}
