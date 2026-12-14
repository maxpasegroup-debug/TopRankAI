import { redirect } from "next/navigation";

// Preserve bookmarks from the former calendar.
export default function ExamDatesPage() {
  redirect("/#exam-dates");
}
